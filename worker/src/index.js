// ZugZugMath armory lookup.
// GET /character?name=Oro%20Shieldwall&region=us
// GET /api/{blizzard path}?namespace=...  read-only passthrough for Claude sessions and tools
//   without the key: only /data/wow/... and Forever character paths, GET only, cached.
// GET /data?path=/data/wow/talent/index&region=us   (Blizzard's public game data, read-only)
// GET /items?q=sabre&region=us   items seen on looked-up characters (needs the ITEMS KV binding)
// GET /items?id=16886
// Asks Blizzard's API (profile-forever-{region}, community-found, not documented by Blizzard)
// and returns only the fields the page uses. The Blizzard key lives in Worker secrets.

const REGIONS = new Set(["us", "eu", "kr", "tw"]);
const CACHE_SECONDS = 600;
const DEFAULT_ORIGINS = ["https://j-boatman.github.io"];
const STATIC_NAMESPACE = "static-1.60.1_70399-forever"; // + "-{region}"; patch-specific, update with the game patch
const DATA_CACHE_SECONDS = 86400;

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
    if (url.pathname === "/") return json({ ok: true, usage: ["/character?name=Name%20Surname&region=us", "/data?path=/data/wow/talent/index&region=us", "/api/data/wow/talent/index?namespace=static-1.60.1_70399-forever-us"] }, 200, cors);
    if (url.pathname.startsWith("/api/")) return passthrough(url, env, ctx, cors);
    if (url.pathname === "/items") return itemsRoute(url, env, ctx, cors);
    if (url.pathname !== "/character" && url.pathname !== "/data") return json({ error: "not_found" }, 404, cors);

    const region = (url.searchParams.get("region") || "us").toLowerCase();
    if (!REGIONS.has(region)) return json({ error: "bad_region", message: "Region must be us, eu, kr or tw." }, 400, cors);
    if (url.pathname === "/data") return staticData(env, ctx, region, url.searchParams, cors);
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
    if (status === 200) ctx.waitUntil(saveItems(env, result.gear));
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

// Read-only pass-through for Blizzard's static game data (talents, spells, items), so tools need no key.
// Only /data/wow/... paths and Forever static namespaces; responses cached for a day.
async function staticData(env, ctx, region, params, cors) {
  const path = params.get("path") || "";
  if (!/^\/data\/wow\/[a-z0-9\-\/]{1,120}$/.test(path) || path.includes("//")) {
    return json({ error: "bad_path", message: "path must look like /data/wow/talent/index" }, 400, cors);
  }
  const ns = params.get("namespace") || `${STATIC_NAMESPACE}-${region}`;
  if (!/^static-[0-9._]+-forever-(us|eu|kr|tw)$/.test(ns)) {
    return json({ error: "bad_namespace", message: "namespace must be a Forever static namespace" }, 400, cors);
  }
  const cache = caches.default;
  const cacheKey = new Request(`https://cache.zugzugmath/data/v1/${region}/${ns}${path}`);
  const hit = await cache.match(cacheKey);
  if (hit) return withHeaders(hit, cors);
  let body;
  try {
    body = await api(env, region, path, ns);
  } catch (e) {
    return json({ error: "upstream", message: "Blizzard's API did not answer. Try again in a minute." }, 502, cors);
  }
  if (!body) return json({ error: "not_found" }, 404, { ...cors, "Cache-Control": "public, max-age=300" });
  const res = json(body, 200, { "Cache-Control": `public, max-age=${DATA_CACHE_SECONDS}` });
  ctx.waitUntil(cache.put(cacheKey, res.clone()));
  return withHeaders(res, cors);
}

async function api(env, region, path, namespace = `profile-forever-${region}`) {
  const tok = await getToken(env);
  const u = `https://${region}.api.blizzard.com${path}?namespace=${namespace}&locale=en_US`;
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
      rangedHit: round(eff(s.ranged_hit)),
      offHandHit: round(eff(s.off_hand_hit)),
      meleeHaste: round(eff(s.melee_haste)),
      rangedHaste: round(eff(s.ranged_haste)),
      spellHaste: round(eff(s.spell_haste)),
      expertise: round(s.expertise),
      offHandExpertise: round(s.off_hand_expertise),
      armorPenetration: round(s.armor_penetration),
      spellPenetration: s.spell_penetration ?? null,
      manaRegenCombat: round(s.mana_regen_combat),
      // Blizzard's own weapon numbers, AP included
      mainHand: { min: round(s.main_hand_damage_min, 1), max: round(s.main_hand_damage_max, 1), speed: round(s.main_hand_speed), dps: round(s.main_hand_dps, 1) },
      offHand: { min: round(s.off_hand_damage_min, 1), max: round(s.off_hand_damage_max, 1), speed: round(s.off_hand_speed), dps: round(s.off_hand_dps, 1) },
      ranged: { min: round(s.ranged_damage_min, 1), max: round(s.ranged_damage_max, 1) },
      mainHandDps: round(s.main_hand_dps, 1),
    };
  }
  // Talents taken in every tree, with Blizzard's text for the rank taken
  out.talents = (active?.specializations ?? []).flatMap((t) => {
    const tree = name(t.specialization) ?? t.specialization_name;
    return (t.talents ?? []).map((x) => ({
      tree: SPEC_NAMES[tree] ?? tree,
      name: name(x.talent) ?? name(x.spell_tooltip?.spell),
      id: x.talent?.id ?? null,
      spellId: x.spell_tooltip?.spell?.id ?? null,
      rank: x.talent_rank ?? null,
      text: x.spell_tooltip?.description ?? null,
    }));
  });
  for (const it of e?.equipped_items ?? []) {
    out.gear.push({
      slot: it.slot?.type ?? null,
      name: it.name ?? null,
      id: it.item?.id ?? null,
      quality: it.quality?.type ?? null,
      armor: it.armor?.value ?? 0,
      weaponDps: round(it.weapon?.dps?.value, 1),
      weapon: it.weapon
        ? {
            min: it.weapon.damage?.min_value ?? null,
            max: it.weapon.damage?.max_value ?? null,
            speed: typeof it.weapon.attack_speed?.value === "number" ? it.weapon.attack_speed.value / 1000 : null,
            school: it.weapon.damage?.damage_class?.type ?? null,
          }
        : null,
      subclass: name(it.item_subclass),
      inventoryType: it.inventory_type?.type ?? null,
      shieldBlock: it.shield_block?.value ?? 0,
      effects: (it.spells ?? []).map((x) => ({ id: x.spell?.id ?? null, name: name(x.spell), text: x.description ?? null })),
      enchants: (it.enchantments ?? []).map((x) => x.display_string ?? null).filter(Boolean),
      stats: (it.stats ?? []).map((x) => ({ type: x.type?.type ?? null, value: x.value ?? 0 })),
    });
  }
  return out;
}

// Items seen on characters. Blizzard's static data lacks many items real characters wear, but a
// character's equipment answer carries each item's stats, so we remember them. Needs a KV namespace
// bound as ITEMS (see wrangler.toml); without it these routes answer {enabled:false} and nothing is stored.
// One key per item: "item:{id}", value = compact record, metadata = what search needs.
function itemRecord(g) {
  const st = {};
  for (const x of g.stats ?? []) if (x.type && x.value) st[x.type] = x.value;
  const rec = { id: g.id, n: g.name, q: g.quality, slot: g.inventoryType ?? g.slot, cls: g.subclass ?? null };
  if (g.armor) rec.armor = g.armor;
  if (Object.keys(st).length) rec.stats = st;
  if (g.weaponDps) rec.wdps = g.weaponDps;
  if (g.weapon) {
    rec.spd = g.weapon.speed != null ? Math.round(g.weapon.speed * 1000) : null;
    rec.dmg = [g.weapon.min, g.weapon.max];
  }
  const fx = (g.effects ?? []).map((x) => x.text).filter(Boolean);
  if (fx.length) rec.fx = fx;
  if (g.shieldBlock) rec.block = g.shieldBlock;
  return rec;
}

async function saveItems(env, gear) {
  if (!env.ITEMS) return;
  try {
    for (const g of gear ?? []) {
      if (!g.id || !g.name || g.slot === "SHIRT" || g.slot === "TABARD" || g.slot === "AMMO") continue;
      const key = `item:${g.id}`;
      if (await env.ITEMS.get(key)) continue; // already known: no write
      const rec = itemRecord(g);
      await env.ITEMS.put(key, JSON.stringify(rec), { metadata: { n: rec.n, q: rec.q, slot: rec.slot } });
    }
  } catch (e) {
    // storing items must never break a lookup
  }
}

async function itemsRoute(url, env, ctx, cors) {
  if (!env.ITEMS) return json({ enabled: false, results: [] }, 200, cors);
  const id = url.searchParams.get("id");
  if (id) {
    if (!/^\d{1,9}$/.test(id)) return json({ error: "bad_id" }, 400, cors);
    const v = await env.ITEMS.get(`item:${id}`);
    return v ? json({ enabled: true, item: JSON.parse(v) }, 200, cors) : json({ error: "not_found" }, 404, cors);
  }
  const q = (url.searchParams.get("q") || "").trim().toLowerCase();
  if (q.length < 2 || q.length > 40) return json({ error: "bad_query", message: "Type at least 2 letters." }, 400, cors);
  const cache = caches.default;
  const cacheKey = new Request(`https://cache.zugzugmath/items/${encodeURIComponent(q)}`);
  const hit = await cache.match(cacheKey);
  if (hit) return withHeaders(hit, cors);
  const keys = [];
  let cursor;
  do {
    const page = await env.ITEMS.list({ prefix: "item:", cursor, limit: 1000 });
    for (const k of page.keys) if (String(k.metadata?.n ?? "").toLowerCase().includes(q)) keys.push(k);
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor && keys.length < 200);
  const picked = keys.slice(0, 20);
  const results = (await Promise.all(picked.map((k) => env.ITEMS.get(k.name)))).filter(Boolean).map((v) => JSON.parse(v));
  const res = json({ enabled: true, results }, 200, { "Cache-Control": "public, max-age=300" });
  ctx.waitUntil(cache.put(cacheKey, res.clone()));
  return withHeaders(res, cors);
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
