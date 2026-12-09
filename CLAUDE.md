# CLAUDE.md

Project guide for Claude Code sessions. Read this first.

## What this is

A WoW Forever stat calculator: what one point of a stat is worth for each class, spec and race. Two outputs share one data file:

- **Web page** `web/index.html`, published as a claude.ai artifact: https://claude.ai/artifact/VMdGAKxbPZALdsZHvdUWhU (slug `e5a11ad1-5f83-4a36-91e4-f5b21781fad7`). It is **public**; every publish needs `shared_live: "public"` and `artifact_title: "ZugZugMath"`. It declares the capability `{sample:{images:true}}` (screenshot reading and "Ask Claude"); don't change the declaration unless asked.
- **Addon** `addon/WoWForeverStats/` for WoW Forever (patch 1.60.1, interface 16001). Installs to `World of Warcraft/_forever_/Interface/AddOns/`.

The owner plays a Tauren Protection Warrior main on a Bazzite (Linux) PC. The repo is `j-boatman/zugzugmath` (public). The owner confirmed the page name **ZugZugMath** (one word) on 2026-12-07: it is the page heading and `<title>`. The addon still uses the old names (WoWForeverStats, `/wfs`); a later rename may add "Need Before Greed" flavour (`/zug`, NEED / GREED / PASS tooltip verdicts, peon-voice chat messages). Don't rename the addon until the owner confirms.

## Layout

```
data/stats.json      single source of truth: rules, classes, specs, races, version, game patch
web/index.html       page; the block between BEGIN/END GENERATED DATA is written by the build
addon/WoWForeverStats/Data.lua   generated, never edit by hand
addon/WoWForeverStats/*.toc      Interface and Version lines are generated
addon/WoWForeverStats/Core.lua   tooltip comparison, /wfs command, patch warning
tools/build.py       python3 tools/build.py [--check] [--package]
tools/armory_check.py  python3 tools/armory_check.py "Name Surname" [--save DIR]: raw Blizzard API check
worker/              Cloudflare Worker for armory lookups (see "Armory lookup")
tools/items.py       python3 tools/items.py: crawls Blizzard's static item data into data/items_blizzard.json (~10 min; re-run each patch)
tools/merge_items.py python3 tools/merge_items.py --marantle .../Data/Items.lua --foreverbot .../wow_forever.db: merges Blizzard + Marantle/ForeverGearDatabase + Foreverbot into web/items.json (both MIT, see NOTICE.md; `git clone --depth 1` them first)
web/items.json       14,587 equippable items for the Compare items search box (committed, 2.3 MB)
CHANGELOG.md         newest first; mirror entries in the page's #changes section
NOTEBOOK.md          running work log: what each session did and what is next. Read its newest "To do next" when starting; add an entry when finishing.
```

## Workflow for any change

1. Numbers go in `data/stats.json`. Bump `version` (+0.1 fixes, +1.0 big additions) and `updated` (America/Chicago date).
2. `python3 tools/build.py --package`, then `python3 tools/build.py --check`.
3. Add a CHANGELOG.md entry and the matching `<li>` at the top of the page's `#changes` list.
4. Check the page script parses (extract the last `<script>` and `node --check` it). If Playwright is available, load the page at 390px and 1200px and confirm no page errors and no horizontal overflow.
5. Commit with a clear message and push to main. (Tag pushes are blocked from Claude Code sessions; the owner tags releases on GitHub.)
6. Republish the page with the artifact tools (publish_files, mode "patch", `as: index.html`).

## Rules for the numbers

- Sources: Warcraft Tavern Forever stats guide, Icy Veins, Method, wow.gg, Blizzard patch notes. Change a number only if Blizzard says so or two independent guides agree; otherwise note it as unconfirmed.
- Check each source's last-updated date (Method shows it on the page; Warcraft Tavern's is in its sitemap, `guide-sitemap1..5.xml` `<lastmod>`). Where sources disagree, use the most recently updated one and name it with its date on the page. Blizzard's patch and hotfix notes outrank every guide whatever its date: a guide's update date doesn't mean every line was updated (Method still said 10 Health per Stamina after the Dec 1, 2026 hotfix made it 15). (Owner's rule, 2026-12-08; it replaces showing ranges with "(sources differ)". Older ranges such as Skyborne haste still need re-checking.)
- Core rules: 14 AP = 1 DPS; 1% melee crit ≈ +1% damage; 1% spell crit ≈ +0.5%; Defense 440 vs level 63 bosses; armor reduction = A / (A + 400 + 85 × 63), cap 75%.
- Strength vs Agility crossover DPS = (strAP − agiAP) / 14 × agiCrit × 100. Check arithmetic by running it.
- Talents and buffs are left out of the per-point numbers. The armory auto-attack estimate (5.0) includes talents; armory stats already contain talents' crit, hit and stats, so never add those again.

## Page conventions

- Keep the existing look: night-blue ground, class colours, Cinzel headings, Inter body, works in light and dark, stacks on phones (`.stack` tables).
- Text from users, screenshots or Claude's answers is set with `textContent` or escaped, never raw HTML.
- Writing on the page: plain, short, sentence case.

## Addon status

Untested in game. First tests should confirm the tooltip line appears and that crit, hit and dodge on items are read as percentages. Lua syntax is checked in CI (`luac5.1 -p`).

## Weekly updates

A scheduled task runs Wednesdays 6:52 AM Central. It attaches this repo, checks Blizzard patch notes and the guides, and when a change is confirmed it follows the workflow above: edit data, build, commit and push to main, republish the page, check CI, then send the owner a short report. Tags can't be pushed from Claude Code sessions; the owner creates release tags on GitHub.

## Armory lookup

- Blizzard's API covers Forever characters through the community-found namespace `profile-forever-{region}` (not documented by Blizzard). Characters are keyed by `{name}-{surname}` lowercase, not realm; level 10+ only. There is no active spec: `/specializations` lists each talent tree with `spent_points`, so the Worker takes the tree with the most points. Confirmed working 2026-12-07 with Oro Shieldwall (profile, statistics, equipment, specializations).
- `worker/` is deployed as `zugzugmath-armory` at https://zugzugmath-armory.zugzugmath.workers.dev (`GET /character?name=Oro%20Shieldwall&region=us`). It returns stats (haste, expertise, armor penetration, each hand's damage and speed included), gear (weapon damage and speed, equip and use effects) and talents taken with Blizzard's text. `GET /data?path=/data/wow/...&region=us` passes through Blizzard's static game data (talents, spells, items) with a day's cache, so tools and cloud sessions don't need the Blizzard key. The static namespace is set in `STATIC_NAMESPACE`; update it with the game patch. Deploy with `cd worker && npx wrangler@4 deploy`. Secrets `BLIZZARD_CLIENT_ID` / `BLIZZARD_CLIENT_SECRET` are set in Cloudflare; the local copy lives in `~/.config/zugzugmath/blizzard.env`, never in the repo or a chat.
- **Cloud sessions don't need the key.** The Worker's read-only passthrough `GET /api/{blizzard path}?namespace=...` allows only `/data/wow/...` and `/profile/wow/character/{slug}[/statistics|equipment|specializations]` with a Forever namespace; static answers are cached a day. `tools/armory_check.py` and `tools/talents.py` use it automatically when `~/.config/zugzugmath/blizzard.env` is missing (`ZZM_PROXY=off` to require the key). `/character` also returns `talents` (tree, id, name, rank, text). The key saved in the claude.ai zugzugmath environment is wrong (401) and no longer needed.
- `tools/talents.py` writes `data/talents.json` (467 talents in trees; `not_in_any_tree` entries are never used). Blizzard's spell data lacks most base abilities (Heroic Strike, Whirlwind, Cleave, Thunder Clap...).
- The claude.ai page cannot call it (artifact pages block outside requests), so it shows a link instead. The lookup runs on the GitHub Pages copy, https://j-boatman.github.io/zugzugmath/, deployed from `web/` by `.github/workflows/pages.yml` on every push to main. The page shows the lookup only on that host and localhost. CORS allows `https://j-boatman.github.io` and localhost.
- Blizzard's data is the source of truth for items: other lists only fill what it lacks, and the page says which source each picked item came from. A reported item error is checked against Blizzard's data first.
- Items: Blizzard's static data lists 7,337 equippable items and misses items real characters wear (Outlaw Sabre, Marbled Buckler, Reliquary Mantle), so `tools/merge_items.py` adds Marantle/ForeverGearDatabase and Foreverbot. Rating rates measured on overlapping items: hit 10, crit 14, dodge 12, parry 15, block 5, expertise 10 per 1%; defense rating 1 per point. Marantle-only weapons lack weapon DPS and armor pieces lack Armor. The Worker can also remember items seen on lookups (`/items`, KV binding `ITEMS`, off until the namespace is created and the Worker redeployed).
- Item hit is a rating, 10 per 1% (Reliquary Mantle "+4 Hit" = 0.4%, confirmed by 172 items in two sources). The addon still needs its first in-game test to confirm it reads item crit, hit and dodge correctly.

