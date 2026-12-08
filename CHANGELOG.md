# Changelog

Newest first. A change before the dot means the project grew a lot; after the dot means fixes and small additions.

## 4.3 · December 8, 2026
- Key stats checked for all 27 specs against Method (patch 1.60.1, updated Dec 1–2, 2026) and Warcraft Tavern. Where both agree the page follows them; where they disagree it says "(sources differ)".
  - Feral Bear: Stamina, then Strength or Agility (was Agility, Stamina).
  - Protection Warrior: Stamina, then Strength or Agility. Protection Paladin: Stamina, then Strength or Intellect.
  - Retribution and Enhancement: Intellect now above Agility.
  - Elemental, Shadow, Fire, Frost: Spirit now above Stamina.
  - Hunters: Agility, Intellect (Stamina dropped; neither guide lists it).
  - Holy Priest, Restoration Shaman, Restoration Druid: Intellect or Spirit (sources differ).
  - Unchanged: Arms, Fury, Holy Paladin, Rogues, Discipline, Arcane, Warlocks, Balance, Feral Cat.
- Tank orders: Protection Paladin now Method's (Defense to 440, Stamina, Hit, Expertise, Spell Power; was wow.gg's). Bear now Defense, Stamina, Armor, Dodge with the disagreement noted (was Icy Veins', which can't be checked automatically).
- Health per Stamina: Warcraft Tavern says 15, Method says 10. Page and addon show 10–15; new rule `healthPerStaminaMin`.
- Wowhead and Icy Veins block automated reads, so they weren't checked.

## 4.2 · December 8, 2026
- "Your damage" section: 22 buffs (party and raid, world buffs, elixirs, food, juju) in `data/stats.json` under `buffs`, applied to the armory stats: flat stats, then % all stats on the total, then AP and crit via the class rates, haste as a multiplier. Each buff shows what removing it would cost. Classic values, unconfirmed for Forever.
- Checked on Oro Shieldwall: Blizzard's main-hand DPS (43.9) = weapon 20.4 + 329 AP / 14, confirming 14 AP = 1 DPS. The API types the Reliquary Mantle's "+4 Hit" as `HIT_RATING`, so item hit is a rating.

## 4.1 · December 8, 2026
- Armory lookup estimates auto-attack DPS: (weapon DPS + AP/14) × (1 + crit) × (1 − miss), 8% base miss vs level 63 less hit, +19% when dual wielding, off hand at half damage. Fills in Your DPS unless you typed your own. Casters, healers and Druid forms are not estimated.

## 4.0 · December 7, 2026
- Armory lookup: enter a character name and surname to fill in class, spec, race, Health, Armor and Defense from Blizzard's armory, through a Cloudflare Worker (`worker/`).
- The page is also published on GitHub Pages (https://j-boatman.github.io/zugzugmath/), where the lookup works; the claude.ai copy links to it.

## 3.1 · December 7, 2026
- New name: ZugZugMath (page title and heading). The addon keeps its old name for now.

## 3.0 · December 6, 2026
- "Your character" calculator: pick class, spec and race, enter your DPS, Health and Mana, and see what each stat and racial is worth for you.
- Item comparison, with screenshot reading by Claude.
- Filter the page to your class and race; shareable build links.
- Moved into a repository: shared data in `data/stats.json`, a build script, and a starter addon (untested in game).

## 2.1 · December 6, 2026
- Added the version number, change log and "How it's worked out" section.

## 2.0 · December 6, 2026
- Expanded to all 9 classes and 27 specs.
- Added tank stats with priorities for Prot Warrior, Prot Paladin and Bear.
- Added all 10 races with stat-related racials priced in stat points.

## 1.1 · December 6, 2026
- Added the damage section for Ret Paladin and Feral Druid.
- Fix: Strength beats Agility for Ret until about 285 DPS (an earlier answer said 140; that's Feral's number).

## 1.0 · December 6, 2026
- First version: Holy Priest, Ret Paladin and Feral Druid primary stats.
