# Notebook

A running log of work sessions: what was done, what's next. Newest first. CHANGELOG.md is for players; this is for us.

## 2026-12-09 (Wednesday)

### Druid forms (5.1, not committed or published)
- Blizzard's Class Deep Dive (Sept 30, 2026): in Cat, Bear and Dire Bear Form the melee auto attack is the equipped weapon's DPS at a fixed 1.0 s (Cat) or 2.5 s (Bear); weapon enchants and procs work in form. Implemented in `armoryDps`: (weapon DPS + AP/14) x sheet scale x attack table; Cat adds Agility x 1 AP; Bear is parried; sheet scale comes from the caster-form sheet.
- Unconfirmed, left out: flat form AP (a guide says 150% of level; classic wiki says level x 2 - 20 for Cat and level x 3 for Bear), whether Agility AP in Bear is 0, ability damage (Shred 200%, Claw 140%, Ravage 435% of weapon damage per Warcraft Tavern's Nov 4 notes), Naturalist (+2-10% all damage), Savage Fury, Predatory Strikes. The Icy Veins Feral stat guide was not read (it may give the form AP rule).
- C16 now has expected values (Cat 69.32, buffed 134.57, worked out separately in Python); Bear 48.27 checked in run.js.

### Reconciled with main (5.0, committed and published)
- Another session pushed the item search, merged item list and gear-aware compare (4.7 to 4.9) while this one worked on DPS accuracy and item reports. Reconciled by moving to origin/main and re-applying the unique parts. Backup of the pre-merge work: `~/zzm-backup-2026-12-09/` and `git stash list` (stash "reconciliation backup").
- Added on top of main: attack-table DPS model (`BOSS` in stats.json, `armoryDps` in the page), with the sheet scale fixed at lookup (`S.arm.k`) so `withItem` swaps don't absorb talents; item source line and report links with `.github/ISSUE_TEMPLATE/`; addon rating conversion (`*RatingPerPct` in rules); `tests/dps/` (49 checks pass).
- Not carried over (main's versions are better): my `tools/items.py` ingest and `--harvest`, rating input boxes. `--check` for items is not on main; worth re-adding to merge_items.py.
- The page's RATE table is hard-coded; the addon reads rules. Could unify.
- Worker not deployed: sheet damage, ammo, haste and weapon types need the main Worker.

## 2026-12-08 (Tuesday)

### Done
- **DPS from the armory (4.1):** `armoryDps()` in `web/index.html` estimates auto-attack DPS after a lookup: (weapon DPS + AP/14) × (1 + crit) × (1 − miss). Miss is 8% vs level 63 less hit, +19% when dual wielding; off hand at half damage. Hunters use the ranged weapon, ranged AP and ranged crit. It fills Your DPS unless the visitor typed their own number. Casters, healers and Druids (forms ignore the weapon) get a short reason instead.
- Tested with mocked armory responses (Fury dual wield, Prot with shield, MM Hunter, Fire Mage) at 390px and 1200px. Not yet tried against a real character: this session's network couldn't reach the Worker.
- Pushed to branch `claude/lucid-fermi-9si8jl`, not main; page not republished yet (owner hasn't approved the merge).

- **Buffs (4.2):** "Your damage" section with 22 buffs (Classic values, unconfirmed for Forever) applied to armory stats; each buff shows what removing it would cost. Tested with Oro Shieldwall's real data: 42.3 DPS bare, 74.9 with six buffs.
- **Confirmed from Oro's real data:** Blizzard's main-hand DPS 43.9 = weapon 20.4 + 329 AP / 14, so 14 AP = 1 DPS holds. The API types the Reliquary Mantle's "+4 Hit" as `HIT_RATING`: item hit is a rating (answers old to-do #1; the item compare and addon still need fixing).
- **New environment:** personal cloud environment "zugzugmath" allows us.api.blizzard.com, oauth.battle.net and the Worker host. The armory Worker works from it.

- **Key stats check (4.3):** all 27 specs against Method and Warcraft Tavern; 15 spec rows changed, see CHANGELOG. Health per Stamina differs (WT 15, Method 10), shown as 10–15. The zugzugmath environment now also allows www.wowhead.com, www.method.gg, www.icy-veins.com, www.warcrafttavern.com and mobalytics.gg (Wowhead, Icy Veins and Mobalytics refuse automated reads).
- **Newest source wins (4.4, owner's rule):** each spec's key stats come from the more recently updated of Method and Warcraft Tavern, shown on the page with the date. Health per Stamina is now 10. CLAUDE.md updated. The weekly task should re-check dates and switch sources when a guide updates.
- **Stamina = 15 Health (4.5):** Blizzard's Dec 1, 2026 hotfix raised it from 10 (above the first 20 Stamina). 4.4 had wrongly followed Method's newer-dated guide, which still says 10. Rule now: Blizzard notes outrank guides.
- **Feral uses weapon DPS in Forever** (Method): Cat paw damage = weapon DPS, Bear normalized. Druids are now estimated (5.1); form AP bonuses are still unconfirmed.

### Talents pulled from the owner's PC (later on 2026-12-08)
- The key in `~/.config/zugzugmath/blizzard.env` works (token 200). Only the copy saved in the claude.ai zugzugmath environment is wrong, so the fix below still applies to cloud sessions. Sessions on the owner's PC can run `tools/talents.py` and `tools/armory_check.py` directly.
- New `tools/talents.py` writes `data/talents.json`: 467 talents in the 27 class trees (Warrior: Arms 17, Fury 18, Protection 18), each with class, tree, order in the tree, max rank and Blizzard's text for every rank. Step 1 below is done except the stat tagging and its CI check.
- 185 index entries are in no tree (about 95 empty records, plus old or unused ones such as Moonkin Form, Lava Burst, Gourmand, "Unknown"). They're listed under `not_in_any_tree` and never used.
- `/profile/.../specializations` returns each talent taken with rank and tooltip text (checked with Oro Shieldwall).
- **Spell data is thin, which matters for the rotations (step 4):** `/data/wow/spell/{id}` and spell search only have talent spells and a few abilities (Mortal Strike, Sunder Armor 7386). Heroic Strike, Whirlwind, Cleave, Thunder Clap, Execute, Overpower, Slam, Rend, Battle and Demoralizing Shout return nothing, so ability ranks, damage and target caps must come from elsewhere: the addon reading tooltips in game, or guides, marked unconfirmed.

### Worker passthrough: cloud sessions no longer need the key (2026-12-08)
- Owner chose this over re-entering the key in the environment. Worker deployed from the owner's PC (version bd440aa9) with `/api/...` read-only passthrough and `talents` in `/character` (step 2 of the list below, Worker side; the page doesn't show them yet).
- Tested locally and live: talent index, a talent, spell search, Oro's specializations, and the blocked cases (non-Forever namespace, other profile paths) return 400.
- `tools/armory_check.py` falls back to the Worker without a local key; `tools/talents.py` gives an identical `data/talents.json` both ways.

### (Resolved by the passthrough) Owner: fix the Blizzard API key
The key saved for oauth.battle.net in the "zugzugmath" environment is rejected: every token request returns 401 "Bad credentials" (checked for about 6 minutes on 2026-12-08).
1. On claude.ai, open the zugzugmath environment's settings, then network secrets, and find the entry for oauth.battle.net (Basic auth).
2. Username = client ID, password = client secret, the same pair as `~/.config/zugzugmath/blizzard.env` on your PC. Check they aren't swapped and have no extra spaces.
3. Start a session on the zugzugmath environment and say "retry the Blizzard key". Test: `curl -s -X POST https://oauth.battle.net/token -d grant_type=client_credentials` should return an access_token.

### Waiting on the key (owner asked on 2026-12-08)
Owner's choices: talent data from Blizzard; Warrior rotations first (Arms, Fury, Protection threat), Classic formulas marked unconfirmed; "DPS by talent" = what each talent adds plus the next point; buffs with Classic values marked unconfirmed (done).
1. Pull all Forever talents (`/data/wow/talent/index`, namespace `static-1.60.1_70399-forever-us`) into `data/talents.json`; see the talent design in the 2026-12-07 entry.
2. Worker returns talents taken (name, rank, tree, Blizzard's text); owner redeploys with `cd worker && npx wrangler@4 deploy`.
3. "Your damage" lists each talent's DPS, for example "Cruelty 5/5: +5% crit = +8 DPS", and the next point.
4. Warrior rotations. Use ability ranks for the character's level (Oro is 33), from Blizzard's spell data if it has them.
5. **Single target vs multi target** (owner request, 2026-12-08): a switch in "Your damage" with a target count (1, 2–3, 4+). Single target uses the boss rotation. Multi target swaps in cleave and AoE abilities (Warrior: Whirlwind, Cleave instead of Heroic Strike, Sweeping Strikes; Protection threat: Thunder Clap, Demoralizing Shout, tab-Sunder) and multiplies their damage by the targets hit, capped per ability (Whirlwind and Cleave hit a set number of targets). Auto-attack and buffs stay single target. Show both totals side by side, for example "1 target: 120 DPS · 4 targets: 260 DPS". Needs the rotation work first; check each ability's target cap in Blizzard's spell text since Forever may change them.

### To do next
- Weekly task: read Blizzard's Forever hotfix posts first (us.forums.blizzard.com); the Dec 1, 2026 post also raised food, bandage and potion healing 25% and outdoor enemy damage 20%. Re-check older "(sources differ)" ranges (Skyborne haste) by date.
- Try a real lookup (Oro Shieldwall) on the GitHub Pages copy once merged and compare the estimate with the character sheet's damage.
- Unconfirmed for Forever: the 19% dual-wield miss is the Classic value. Glancing blows and boss dodge are left out.
- The earlier list below still stands.

## 2026-12-07 (Monday)

### Done

**Renamed the page to ZugZugMath (3.1)**
- Gold "ZugZugMath" title above the heading; browser tab and claude.ai artifact title renamed.
- Name confirmed by the owner. The addon keeps WoWForeverStats and `/wfs` until its own rename is decided.

**Blizzard API: confirmed it covers WoW Forever**
- Created a Blizzard developer client. Its keys live in `~/.config/zugzugmath/blizzard.env` (private, never in the repo or chat).
- `tools/armory_check.py "Name Surname"` calls the API directly.
- Namespace `profile-forever-us`; characters are `{name}-{surname}`, not realm. Profile, statistics, equipment and specializations all return 200. Not documented by Blizzard; found by the community.

**Armory lookup Worker (`worker/`)**
- Cloudflare Worker `zugzugmath-armory` at https://zugzugmath-armory.zugzugmath.workers.dev, on the owner's Cloudflare account (workers.dev subdomain `zugzugmath`, free tier).
- `GET /character?name=Oro%20Shieldwall&region=us` returns class, spec, race, level, stats and gear. Cached 10 minutes; only github.io and localhost pages may call it.
- Blizzard keys stored as Cloudflare secrets.

**ZugZugMath 4.0: lookup on the page, GitHub Pages copy**
- "Look up on the armory" box in Your character fills class, spec, race, Health, Mana, Armor, Defense.
- Published at https://j-boatman.github.io/zugzugmath/ by `.github/workflows/pages.yml` on every push to main. First deploy failed (old action versions); fixed.
- The claude.ai artifact can't make outside requests, so it shows a link to the GitHub copy instead.

**Spec detection fixes**
- Forever has no active spec, only points per talent tree. Now: tree with the most points (Ramadon Steve showed Holy instead of Ret).
- Blizzard's tree names "Elemental Combat", "Shadow Magic" and "Feral Combat" now map to the page's specs (Orostorm Ironbark showed Balance instead of Feral). All 27 trees checked.

**Tooling on the owner's PC**
- VS Code Live Preview extension installed for editing the page.
- `gh` logged in, so pushes work. Wrangler logged in to Cloudflare via OAuth.
- Claude in Chrome works with the owner's Flatpak Chrome: allowed it to start host programs (`flatpak override --talk-name=org.freedesktop.Flatpak`) and added a wrapper that runs `claude --chrome-native-host` through `flatpak-spawn --host`, plus its manifest under `~/.var/app/com.google.Chrome/`. If it stops connecting, check those, fully quit Chrome, then `/chrome` → Reconnect.

### To do next

Re-sorted later the same evening. Furor turned out to be in Forever's Feral tree, so smarter spec detection dropped down the list.

1. **Item hit and crit: rating or percent?** Reliquary Mantle shows "+4 Hit" with 0.4% melee hit. Compare item stats with character totals across several characters through the API (no game needed). If they're ratings, fix the page's item comparison and the addon.
2. **Addon bug:** `dpsDelta` in `addon/WoWForeverStats/Core.lua` adds Intellect's spell crit to melee crit (Ret, Enhancement, Hunters).
3. **After a lookup:** hide Mana for rage and energy classes; show talent points per tree.
4. **Fill Compare items from armory gear:** pick a slot, Equipped fills in.
5. **Talent stat effects:** see the design below.
6. **Weekly task:** also watch for Blizzard documenting the Forever API.
7. **Cloudflare:** swap Wrangler's broad OAuth login for an API token limited to Workers (can do through Claude in Chrome now).
8. **Generate the damage table** ("~285 DPS" and so on) from `data/stats.json`.
9. **Smarter spec detection,** only if a lookup is wrong again: deepest talent taken, Cat vs Bear from gear.
10. **Owner:** test the addon in game; decide the addon rename; create release tags `v3.1` and `v4.0` on GitHub.

### Design: what each talent point does to your stats

Owner request. CLAUDE.md says "Talents and buffs are intentionally left out"; update that rule when this ships.

**What Blizzard gives us**
- `/data/wow/talent/index` (namespace `static-1.60.1_70399-forever-us`): all 652 Forever talents. Each `/data/wow/talent/{id}` has class, spec tree and `rank_descriptions` (text for every rank).
- `/profile/.../specializations`: talents a character took, with rank and tooltip.
- Forever's talents are custom (Vanguard, Master of Defense), so guides won't cover them. Blizzard's text is the source.
- Character stats from the armory already include talents, so never add talent effects on top of armory numbers.

**Data**
- `tools/talents.py` pulls every talent into `data/talents.json` (generated and committed; re-run after patches; the weekly task checks for changes).
- It tags each talent's stat effect from its text with simple patterns, for example "Increases your chance to Block ... by 5%" becomes block +1% per rank. Fields: stat (block, dodge, parry, crit, hit, armor, health, mana, strength, agility, stamina, intellect, spirit, defense, attack power, spell power, healing), kind (flat % / % of a stat / flat), per rank, max rank, and a condition such as "in Defensive Stance", "with a shield" or "in Bear Form".
- `data/talent_effects.json` holds hand checks and corrections. The build fails if a talent mentions a stat word but has no tag and no "no stat effect" note, so nothing slips through.
- Talents that only change abilities, rage or cooldowns get "no stat change".

**Page: a Talents panel under Your character**
- Filled after an armory lookup. Without one, the class's stat talents are listed with rank steppers so anyone can plan.
- One column per tree (stacked on phones). Each taken talent shows name, rank (for example 5/5) and Blizzard's one-line text. Stat talents get a gold chip such as "+5% Block"; the rest are dimmed with "No stat change".
- A "for you" line in the same units as the stat cards, for example "Toughness 5/5: +10% Armor from items = +200 Armor, 0.4% less damage taken".
- A "next point" line for talents with ranks left, so a talent point can be compared with gear, for example "Next point in Cruelty: +1% crit, about +1.5 DPS at 150 DPS".
- A total line: "Your talents add +5% Block, +2% crit, +4% Stamina." Conditional effects are marked, for example "(Defensive Stance)".
- Percent-of-stat talents (such as +x% Stamina) also change the per-point cards: "1 Stamina = 15.75 Health" includes them.

**Worker:** return talents taken (name, id, rank, tree) along with points per tree.

**Addon:** use the same table; `/wfs talents` lists your stat talents. The addon reads talents in game.

**Phases**
1. Pull all talents, auto-tag them, review the tags by hand, and write the CI check.
2. Worker sends talents; the page shows the read-only panel after a lookup.
3. "For you" and "next point" values; percent talents feed the stat cards.
4. Planner with rank steppers when there's no lookup.
5. Addon.

**Open questions for the owner:** show every talent or only stat-changing ones (default: all, with non-stat ones dimmed)? Should the planner (phase 4) be in the first release?
