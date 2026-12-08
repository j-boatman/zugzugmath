# Notebook

A running log of work sessions: what was done, what's next. Newest first. CHANGELOG.md is for players; this is for us.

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

1. **Item hit: rating or percent?** Reliquary Mantle shows "+4 Hit" and the character's melee hit is 0.4%, so item hit may be a rating (10 = 1%). Check a second item, and crit too. If confirmed, fix the page's item comparison and the addon (both treat item hit and crit as percent).
2. **Addon bug:** `dpsDelta` in `addon/WoWForeverStats/Core.lua` adds Intellect's spell crit to melee crit for Ret, Enhancement and Hunters. Fix it.
3. **Spec detection, smarter:** ignore common starter talents (Furor for Druids, and similar) and weigh the deepest talent taken. Decide on ties. Feral Cat vs Bear can't be told from talents; maybe from gear.
4. **Use armory gear in Compare items:** fill "Equipped" from the looked-up character's item in a chosen slot.
5. **Page polish after a lookup:** Mana does nothing for rage and energy classes, so hide it or say so. Maybe show talent points per tree.
6. **Addon in-game test:** tooltip line appears; crit, hit and dodge read correctly.
7. **Owner decisions:** addon rename (`/zug`, NEED / GREED / PASS); create release tags `v3.1` and `v4.0` on GitHub.
8. **Security tidy-up (optional):** swap Wrangler's broad OAuth login for a Cloudflare API token limited to Workers.
9. **Hand-written numbers on the page:** the damage table ("~285 DPS" and so on) isn't generated from `data/stats.json`. Generate it or add it to the check.
10. **Weekly task:** also watch for Blizzard documenting the Forever API, since the namespace may change.
