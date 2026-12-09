# Changelog

Newest first. A change before the dot means the project grew a lot; after the dot means fixes and small additions.

## 5.1 · December 9, 2026
- Druids in Cat and Bear Form now get an auto-attack estimate. Blizzard changed Forever so the form's melee auto attack does your weapon's DPS (Class Deep Dive, September 30, 2026), at a fixed 1.0 s in Cat Form and 2.5 s in Bear Form whatever the weapon's speed. The page counts weapon DPS + Attack Power ÷ 14, with Cat Form turning Agility into Attack Power and Bear Form parried from the front. Balance and Restoration still aren't estimated.
- Not counted: flat Attack Power from the form (one guide says 150% of level, the classic formulas differ, nothing from Blizzard), form abilities, and the Naturalist, Savage Fury and Predatory Strikes talents.
- Buffs that add Agility now raise Cat Form's Attack Power.

## 5.0 · December 9, 2026
- Auto-attack DPS uses a level 63 attack table: boss dodge 6.5% and, for tank specs, parry 14% (both less Expertise), 40% glancing blows at 65% damage, 4.8% less crit, first 1% of hit ignored. Values are from mythicsim-forever-engine and unconfirmed for Forever.
- Counts passive talent damage, off-hand talents, enchants, scopes and melee haste by scaling to Blizzard's character-sheet damage; adds ammo and ranged (quiver) haste; works out Flurry and extra-attack talents from their text; uses ranged and off-hand hit. The scale is fixed when you look a character up, so a gear swap keeps your talents counted.
- Everything read from the character sheet needs the Worker on main to be deployed; until then the page says what isn't counted.
- Compare items: a line under each picked item says where its numbers came from (Blizzard's data, gaps filled from another list, not in Blizzard's data, or edited by hand). Two links report wrong item data or a missing item as a pre-filled GitHub issue (forms in `.github/ISSUE_TEMPLATE/`).
- Addon converts item hit, crit and dodge ratings (10, 14 and 12 per 1%) before working out DPS. Lua not run; CI checks syntax.
- DPS test cases in `tests/dps/` (20 anonymized characters, `node tests/dps/run.js`).

## 4.9 · December 9, 2026
- Item search list merged from three sources (`tools/merge_items.py`): Blizzard's static data, Marantle/ForeverGearDatabase and ForeverbotDev/Foreverbot (both MIT, credited in `NOTICE.md`). 14,587 items, up from 7,337; all 15 of Oro's previously missing items are now found.
- Rating conversions measured on items present in both Blizzard's list and Marantle's percents: hit 10, crit 14, dodge 12, parry 15, block 5, expertise 10 rating per 1%; defense rating is 1 per Defense point. This settles the "item hit looks like a rating" question: +4 Hit is 0.4%.
- Hit, crit, dodge and Defense are now filled in for searched items and for gear picked from the armory.
- Gaps left: weapons found only in Marantle have no weapon DPS (440 of 3,104 weapons), and armor pieces found only there have no base Armor. The search says what to add by hand.
- `tools/items.py` now writes `data/items_blizzard.json` (the Blizzard base).

## 4.8 · December 9, 2026
- Compare items: item search box. `web/items.json` holds 7,337 equippable items from Blizzard's Forever static data (`tools/items.py`, 1.1 MB), and picking one fills the card. On the GitHub Pages copy it also asks the Worker for items seen on armory lookups (needs the ITEMS KV binding, off until set up).
- Gaps: Blizzard's static data lacks items real characters wear (Outlaw Sabre, Marbled Buckler, Reliquary Mantle are missing). Crit, hit, dodge and defense on items come only as ratings, so they are not filled in.
- Worker: saves items seen on lookups and serves `/items`.

## 4.7 · December 9, 2026
- Compare items now uses your gear. After an armory lookup, a swap is worked out on your whole set (Attack Power, crit, hit and each weapon) with the same model as Your damage, so hit past the cap and a weapon that replaces yours are counted properly. Tanks get the auto-attack DPS (threat) line too.
- New "Swap out one of my equipped items" picker fills the Equipped item from your armory gear. Hit, crit, dodge and defense on armory items are left out of the fill because their units are unconfirmed (item hit looks like a rating).
- Your damage lists each weapon's weapon DPS and share.
- Not gear-aware yet: casters, healers and Druid forms (still use your DPS number).

## 4.6 · December 8, 2026
- Layout: each section is now its own page, chosen from a sticky tab bar (scrolls sideways on phones) or Back/Next buttons at the bottom. Your build stays as you left it when you switch tabs.

## 4.5 · December 8, 2026
- Fix: Health per Stamina back to 15. Blizzard's WoW Forever hotfixes of December 1, 2026: "Stamina now provides 15 health per point (was 10 health per point) of Stamina above 20 points of Stamina." Method's guides (dated Dec 1–2) still say 10; a guide's update date doesn't mean every line was updated. 4.4's switch to 10 was wrong.
- Source rule: Blizzard's patch and hotfix notes outrank any guide, whatever its date.

## 4.4 · December 8, 2026
- New source rule: where guides disagree, use the most recently updated one. Dates: Method's "Last Updated" on each guide; Warcraft Tavern's `<lastmod>` from its sitemap (matches the dates shown on its Warlock guides).
- Key stats rebuilt from the newer guide per spec, with the guide and date shown under each spec. Warcraft Tavern is newer for Retribution (Nov 12 vs Nov 9), Marksmanship and Survival (Dec 5 vs Nov 29) and Holy Priest (Dec 4 vs Dec 2), and the only guide for Discipline; Method is newer for the other 22.
  - Feral Cat: Strength = Agility (was Agility, Strength). Bear: Stamina, Strength, Agility (Method's weights).
  - Protection Warrior back to Stamina, Agility, Strength (Method). Protection Paladin: Stamina (Method lists no other primary stat).
  - Beast Mastery: Agility = Intellect (with Careful Aim), Strength. Marksmanship and Survival: Agility, Intellect, Spirit.
  - Healers, casters and Warlocks: Intellect, Spirit (Stamina dropped; the newer guide doesn't list it). Enhancement: Strength, Intellect, Agility, Spirit.
- Tank lists: Bear now follows Method's stat weights (Expertise, Hit, Crit, Stamina, Defense, Strength, Agility, Armor; Dodge worth nothing). "Sources differ" notes removed.
- Health per Stamina: 10 (Method, Dec 2) over 15 (Warcraft Tavern stats guide, Dec 1). The 10–15 range and `healthPerStaminaMin` are gone.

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
