// ZugZugMath armory lookup.
// GET /character?name=Oro%20Shieldwall&region=us
// GET /api/{blizzard path}?namespace=...  read-only passthrough for Claude sessions and tools
//   without the key: only /data/wow/... and Forever character paths, GET only, cached.
// Asks Blizzard's API (profile-forever-{region}, community-found, not documented by Blizzard)
// and returns only the fields the page uses. The Blizzard key lives in Worker secrets.

const REGIONS = new Set(["us", "eu", "kr", "tw"]);
const CACHE_SECONDS = 600;
const DEFAULT_ORIGINS = ["https://j-boatman.github.io"];

// Blizzard's Forever talent tree names that differ from the page's spec names.
// "Feral" matches the page's "Feral (Cat)" or "Feral (Bear)"; the page keeps whichever the visitor chose.
const SPEC_NAMES = { "Elemental Combat": "Elemental", "Shadow Magic": "Shadow", "Feral Combat": "Feral" };

let token = null; // { value, expires } reused while this Worker instance lives

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get("Origin") || "";
    const cors = corsHeaders(origin, env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405, cors);

    const url = new URL(request.url);
    if (url.pathname === "/") return json({ ok: true, usage: ["/character?name=Name%20Surname&region=us", "/api/data/wow/talent/index?namespace=static-1.60.1_70399-forever-us"] }, 200, cors);
    if (url.pathname.startsWith("/api/")) return passthrough(url, env, ctx, cors);
    if (url.pathname !== "/character") return json({ error: "not_found" }, 404, cors);

    const region = (url.searchParams.get("region") || "us").toLowerCase();
    if (!REGIONS.has(region)) return json({ error: "bad_region", message: "Region must be us, eu, kr or tw." }, 400, cors);
    const slug = toSlug(url.searchParams.get("name") || "");
    if (!slug) return json({ error: "bad_name", message: "Enter a first name and surname, like Oro Shieldwall." }, 400, cors);

    const cache = caches.default;
    const cacheKey = new Request(`https://cache.zugzugmath/v4/${region}/${encodeURIComponent(slug)}`);
    const hit = await cache.match(cacheKey);
    if (hit) return withHeaders(hit, cors);

    let result, status;
    try {
      [result, status] = await lookup(env, region, slug);
    } catch (e) {
      return json({ error: "upstream", message: "Blizzard's API did not answer. Try again in a minute." }, 502, cors);
    }
    const res = json(result, status, { "Cache-Control": `public, max-age=${status === 200 ? CACHE_SECONDS : 60}` });
    if (status === 200 || status === 404) ctx.waitUntil(cache.put(cacheKey, res.clone()));
    return withHeaders(res, cors);
  },
};

// "Oro Shieldwall" or "oro-shieldwall" -> "oro-shieldwall"; letters (any script), apostrophes, hyphens
function toSlug(raw) {
  const s = raw.trim().toLowerCase().replace(/\s+/g, "-");
  return /^[\p{L}'-]{2,40}$/u.test(s) && s.includes("-") ? s : "";
}

async function getToken(env) {
  if (token && token.expires > Date.now() + 60_000) return token.value;
  const res = await fetch("https://oauth.battle.net/token", {
    method: "POST",
    headers: {
      Authorization: "Basic " + btoa(`${env.BLIZZARD_CLIENT_ID}:${env.BLIZZARD_CLIENT_SECRET}`),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  if (!res.ok) throw new Error(`token ${res.status}`);
  const body = await res.json();
  token = { value: body.access_token, expires: Date.now() + body.expires_in * 1000 };
  return token.value;
}

async function api(env, region, path) {
  const tok = await getToken(env);
  const u = `https://${region}.api.blizzard.com${path}?namespace=profile-forever-${region}&locale=en_US`;
  const res = await fetch(u, { headers: { Authorization: `Bearer ${tok}` } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${path} ${res.status}`);
  return res.json();
}

async function lookup(env, region, slug) {
  const base = `/profile/wow/character/${encodeURIComponent(slug)}`;
  const profile = await api(env, region, base);
  if (!profile) {
    return [{ error: "not_found", message: "No character by that name. It must be level 10 or higher and have logged out since reaching it." }, 404];
  }
  const [stats, equipment, specs] = await Promise.all([
    api(env, region, base + "/statistics").catch(() => null),
    api(env, region, base + "/equipment").catch(() => null),
    api(env, region, base + "/specializations").catch(() => null),
  ]);
  return [shape(region, profile, stats, equipment, specs), 200];
}

const name = (x) => (x && typeof x === "object" ? x.name ?? null : x ?? null);
const eff = (x) => (x && typeof x === "object" ? x.effective ?? x.value ?? null : x ?? null);
const round = (x, dp = 2) => (typeof x === "number" ? Math.round(x * 10 ** dp) / 10 ** dp : null);

function shape(region, p, s, e, sp) {
  // Forever lists every talent tree with points in it, not one active spec: take the tree with the most points.
  const active = sp?.specialization_groups?.find((g) => g.is_active) ?? sp?.specialization_groups?.[0];
  const points = (t) => t.spent_points ?? (t.talents ?? []).reduce((n, x) => n + (x.talent_rank ?? 0), 0);
  const trees = (active?.specializations ?? []).map((t) => ({ name: name(t.specialization) ?? t.specialization_name, points: points(t) }));
  const top = trees.filter((t) => t.points > 0).sort((x, y) => y.points - x.points)[0];
  const spec = SPEC_NAMES[top?.name] ?? top?.name ?? name(p.active_spec);
  const out = {
    region,
    name: p.name,
    surname: p.surname ?? null,
    level: p.level,
    race: name(p.race),
    class: name(p.character_class),
    spec,
    talentPoints: Object.fromEntries(trees.map((t) => [t.name, t.points])),
    talents: (active?.specializations ?? []).flatMap((t) =>
      (t.talents ?? []).map((x) => ({
        tree: name(t.specialization) ?? t.specialization_name ?? null,
        id: x.talent?.id ?? null,
        name: x.talent?.name ?? x.spell_tooltip?.spell?.name ?? null,
        rank: x.talent_rank ?? null,
        text: x.spell_tooltip?.description ?? null,
      }))
    ),
    faction: name(p.faction),
    guild: name(p.guild),
    lastLogin: p.last_login_timestamp ?? null,
    stats: null,
    gear: [],
  };
  if (s) {
    out.stats = {
      health: s.health ?? null,
      power: s.power ?? null,
      powerType: name(s.power_type),
      strength: eff(s.strength),
      agility: eff(s.agility),
      stamina: eff(s.stamina),
      intellect: eff(s.intellect),
      spirit: eff(s.spirit),
      armor: eff(s.armor),
      defense: eff(s.defense),
      dodge: round(eff(s.dodge)),
      parry: round(eff(s.parry)),
      block: round(eff(s.block)),
      meleeCrit: round(eff(s.melee_crit)),
      meleeHit: round(eff(s.melee_hit)),
      rangedCrit: round(eff(s.ranged_crit)),
      spellCrit: round(eff(s.spell_crit)),
      spellHit: round(eff(s.spell_hit)),
      attackPower: s.attack_power ?? null,
      rangedAttackPower: s.ranged_attack_power ?? null,
      spellPower: s.spell_power ?? null,
      healing: s.spell_healing ?? null,
      manaRegen: round(s.mana_regen),
      mainHandDps: round(s.main_hand_dps, 1),
    };
  }
  for (const it of e?.equipped_items ?? []) {
    out.gear.push({
      slot: it.slot?.type ?? null,
      name: it.name ?? null,
      id: it.item?.id ?? null,
      quality: it.quality?.type ?? null,
      armor: it.armor?.value ?? 0,
      weaponDps: round(it.weapon?.dps?.value, 1),
      stats: (it.stats ?? []).map((x) => ({ type: x.type?.type ?? null, value: x.value ?? 0 })),
    });
  }
  return out;
}

// Read-only Blizzard passthrough. Paths and query parameters are allowlisted; answers are cached.
const API_PATH = /^\/(data\/wow\/[a-z0-9\/_-]{1,120}|profile\/wow\/character\/[\p{L}'-]{2,40}(\/(statistics|equipment|specializations|appearance|character-media))?)$/u;
const API_NAMESPACE = /^(static|dynamic|profile)-([0-9._]+-)?forever-(us|eu|kr|tw)$/;
const API_PARAMS = new Set(["namespace", "locale", "_page", "_pageSize", "orderby", "name.en_US", "id"]);

async function passthrough(url, env, ctx, cors) {
  const path = decodeURIComponent(url.pathname.slice(4));
  const ns = url.searchParams.get("namespace") || "";
  const m = API_NAMESPACE.exec(ns);
  if (!API_PATH.test(path) || !m) {
    return json({ error: "not_allowed", message: "Only /api/data/wow/... and /api/profile/wow/character/... with a Forever namespace." }, 400, cors);
  }
  if (path.startsWith("/profile/") !== ns.startsWith("profile-")) return json({ error: "not_allowed", message: "Profile paths need a profile namespace." }, 400, cors);
  const q = new URLSearchParams();
  for (const [k, v] of url.searchParams) if (API_PARAMS.has(k)) q.set(k, v.slice(0, 80));
  if (!q.has("locale")) q.set("locale", "en_US");
  const region = m[3];
  const cacheKey = new Request(`https://cache.zugzugmath/api1/${region}${path}?${q}`);
  const hit = await caches.default.match(cacheKey);
  if (hit) return withHeaders(hit, cors);
  let res;
  try {
    const tok = await getToken(env);
    res = await fetch(`https://${region}.api.blizzard.com${path}?${q}`, { headers: { Authorization: `Bearer ${tok}` } });
  } catch (e) {
    return json({ error: "upstream", message: "Blizzard's API did not answer. Try again in a minute." }, 502, cors);
  }
  const body = res.ok || res.status === 404 ? await res.text() : JSON.stringify({ error: "upstream", status: res.status });
  const age = res.ok ? (ns.startsWith("static-") ? 86400 : CACHE_SECONDS) : 60;
  const out = new Response(body, { status: res.ok ? 200 : res.status === 404 ? 404 : 502, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": `public, max-age=${age}` } });
  if (res.ok || res.status === 404) ctx.waitUntil(caches.default.put(cacheKey, out.clone()));
  return withHeaders(out, cors);
}

function corsHeaders(origin, env) {
  const allowed = (env.ALLOWED_ORIGINS ? env.ALLOWED_ORIGINS.split(",") : DEFAULT_ORIGINS).map((x) => x.trim());
  const local = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  const h = { "Access-Control-Allow-Methods": "GET, OPTIONS", Vary: "Origin" };
  if (origin && (local || allowed.includes(origin))) h["Access-Control-Allow-Origin"] = origin;
  return h;
}

function json(body, status, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
  });
}

function withHeaders(res, extra) {
  const r = new Response(res.body, res);
  for (const [k, v] of Object.entries(extra)) r.headers.set(k, v);
  return r;
}
