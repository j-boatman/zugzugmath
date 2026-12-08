# ZugZugMath

*Work work. Formerly "WoW Forever Stats"; the addon still uses that name until its rename.*


What one stat point is worth in WoW Forever, for every class, spec and race, as a web calculator and an in-game addon that share one set of numbers.

- **Web page:** https://claude.ai/artifact/VMdGAKxbPZALdsZHvdUWhU (source in `web/index.html`)
- **Addon:** `addon/WoWForeverStats` (zip builds go in `dist/`)
- **Data:** `data/stats.json`, the single source of truth for both

## What's in here

```
data/stats.json            stat rates, specs, races, racials, game version
web/index.html             the cheat sheet and calculator (data block is generated)
addon/WoWForeverStats/     the addon
  WoWForeverStats.toc      Interface and Version lines are generated
  Data.lua                 generated from data/stats.json
  Core.lua                 tooltip comparison and /wfs command
tools/build.py             regenerates the page data, Data.lua and the .toc
.github/workflows/check.yml  fails a push if generated files are stale
CHANGELOG.md               every version, newest first
```

## Changing a number

1. Edit `data/stats.json` (and `version` / `updated` at the top).
2. Run `python3 tools/build.py --package`.
3. Add an entry to `CHANGELOG.md`, and to the change log section in `web/index.html`.
4. Commit, then republish the page.

Text on the page that isn't calculator data (reference tables, tank priorities, notes) is still edited directly in `web/index.html`.

## The addon

Install: copy the `WoWForeverStats` folder (or unzip the file from `dist/`) into
`World of Warcraft/_forever_/Interface/AddOns/`, then restart the game.

- Hover any gear: the tooltip adds a "Vs equipped" line. Damage specs get a DPS change; tanks get Health, Armor, Dodge and Defense changes; healers and casters get Spell or Healing Power, crit and Mana changes.
- `/wfs` shows what one point of each stat is worth for you.
- `/wfs spec 3` or `/wfs spec Protection` sets your spec (the game doesn't report talent specs the way retail does).
- `/wfs dps 150` sets your DPS or HPS, used for crit and hit values.
- `/wfs tooltip off` turns the tooltip line off.
- After a patch it warns in chat if its data was made for a different game version.

**Status: untested in game.** The item stat names (`ITEM_MOD_*`) and tooltip hooks follow the modern WoW API that Forever is built on. Some may differ in Forever; the first in-game test should check that the tooltip line appears and that crit and hit on items are read as percentages.

## How the numbers work

The rules (14 AP = 1 DPS, crit per Agility or Intellect by class, crit damage, Defense and Armor math) and the sources behind them are explained in the "How it's worked out" section of the web page.

## Weekly updates

A scheduled task runs every Wednesday at 6:52 AM Central, after Tuesday maintenance. It checks Blizzard patch notes and the guides for changes, updates the live page when a change is confirmed by Blizzard or two guides, and sends a summary.

## Armory lookup

`worker/` is a Cloudflare Worker that looks up a WoW Forever character through Blizzard's API and returns class, spec, race, stats and gear: `https://zugzugmath-armory.zugzugmath.workers.dev/character?name=Oro%20Shieldwall&region=us`. It holds the Blizzard API key as a Cloudflare secret. `tools/armory_check.py` makes the same calls from the command line, reading the key from `~/.config/zugzugmath/blizzard.env`.
