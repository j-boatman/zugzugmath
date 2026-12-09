# Auto-attack DPS test cases

20 real characters (level 33–60, US region) from one guild roster, recorded 2026-12-08 through the Worker code in `worker/` and checked against the page at version 5.0. Names are left out on purpose.

Run the offline checks with `node tests/dps/run.js`. Inputs and expected values are in `cases.json`.

## The rule being tested

Auto-attack against a level 63 boss:

- Weapon DPS + AP / 14 (plus ammo for Hunters), scaled to the damage on the character sheet from Blizzard. That carries passive talents, off-hand talents, enchants, scopes and melee haste.
- Ranged haste (quivers) is added for Hunters.
- Flurry, and the extra-attack part of Weaponmaster and Hack and Slash, are worked out from crit and hit chance.
- Miss 8%, +19% when dual wielding, less hit (the first 1% of hit does not count).
- Melee only: dodge 6.5% less Expertise, and 40% glancing blows for 65% damage. Tank specs are also parried 14% less Expertise.
- Crit is sheet crit less 4.8%.

The boss values are from [mythicsim-forever-engine](https://github.com/sage3648/mythicsim-forever-engine) (MIT), which takes its level 63 column from its Classic-era reference. They are unconfirmed for Forever.

- **Expected** is calculated separately from the page code. **Page** is what the page showed in headless Chromium. A case passes within 0.05 DPS.
- **Buffed** ticks: Battle Shout, Blessing of Might, Blessing of Kings, Mark of the Wild, Rallying Cry of the Dragonslayer, Elixir of the Mongoose, Warchief’s Blessing (Classic values).

## Results

13 cases give a DPS figure and 7 decline. Page against expected: 40 of 40 checks pass. No page errors or horizontal overflow at 390 or 1200 px.

| Case | Character | Version 4.6 | Expected | Page | Buffed expected | Buffed page |
|---|---|---|---|---|---|---|
| C01 | 33 Tauren Protection Warrior | 42.3 | 25.2 | 25.2 DPS | 64.4 | 64.4 DPS |
| C02 | 60 Tauren Fury Warrior | 137.5 | 131.9 | 131.9 DPS | 259.4 | 259.4 DPS |
| C03 | 60 Tauren Protection Warrior | 88.7 | 60.7 | 60.7 DPS | 119.7 | 119.7 DPS |
| C04 | 60 Orc Protection Warrior | 94.6 | 64.9 | 64.9 DPS | 126.0 | 126 DPS |
| C05 | 60 Orc Beast Mastery Hunter | 91.0 | 112.2 | 112.3 DPS | 166.6 | 166.6 DPS |
| C06 | 60 Tauren Survival Hunter | 94.6 | 110.3 | 110.3 DPS | 162.0 | 162 DPS |
| C07 | 57 Orc Beast Mastery Hunter | 89.1 | 113.7 | 113.6 DPS | 169.1 | 169.1 DPS |
| C08 | 60 Orc Combat Rogue | 127.7 | 134.7 | 134.7 DPS | 262.6 | 262.6 DPS |
| C09 | 57 Undead Assassination Rogue | 102.7 | 76.4 | 76.4 DPS | 156.1 | 156.1 DPS |
| C10 | 54 Undead Subtlety Rogue | 97.2 | 73.9 | 73.9 DPS | 153.7 | 153.7 DPS |
| C11 | 60 Windshaper Skyborne Restoration Shaman | — | — | — | — | — |
| C12 | 60 Windshaper Skyborne Enhancement Shaman | 112.6 | 93.2 | 93.2 DPS | 176.3 | 176.3 DPS |
| C13 | 60 Tauren Enhancement Shaman | 120.4 | 100.3 | 100.3 DPS | 186.9 | 186.9 DPS |
| C14 | 60 Undead Holy Paladin | — | — | — | — | — |
| C15 | 60 Undead Protection Paladin | 65.4 | 41.7 | 41.7 DPS | 92.3 | 92.3 DPS |
| C16 | 60 Tauren Feral Druid | — | — | — | — | — |
| C17 | 60 Tauren Restoration Druid | — | — | — | — | — |
| C18 | 53 Undead Holy Priest | — | — | — | — | — |
| C19 | 60 Orc Frost Mage | — | — | — | — | — |
| C20 | 60 Undead Affliction Warlock | — | — | — | — | — |

## Inputs

| Case | AP / ranged AP | Crit % (melee / ranged) | Hit % (main / off / ranged) | Expertise | Sheet DPS (main / off) | Ranged haste | Speed procs |
|---|---|---|---|---|---|---|---|
| C01 | 329 / 131 | 4.31 / 2.51 | 0.4 / 0.4 / 0.4 | 0 | 43.9 / 0 | 0% | — |
| C02 | 756 / 432 | 19.5 / 11.3 | 9.2 / 19.2 / 9.2 | 0 | 92.9 / 58.9 | 0% | Flurry 3 |
| C03 | 618 / 324 | 10.55 / 0 | 3.3 / 3.3 / 3.3 | 0 | 92.6 / 0 | 0% | — |
| C04 | 706 / 316 | 10.75 / 4.11 | 3.2 / 3.2 / 3.2 | 0 | 98.8 / 0 | 0% | — |
| C05 | 658 / 846 | 10.25 / 10.61 | 1.7 / 1.7 / 1.7 | 0 | 92 / 23.8 | 13% | — |
| C06 | 641 / 774 | 16.12 / 15.64 | 8 / 8 / 8 | 0.5 | 83.4 / 64.9 | 0% | — |
| C07 | 634 / 817 | 9.67 / 11.03 | 0 / 0 / 0 | 0 | 90.3 / 22.9 | 13% | — |
| C08 | 641 / 768 | 19.45 / 18.41 | 10.7 / 10.7 / 7.7 | 2 | 87.6 / 82.5 | 0% | Hack and Slash 1 |
| C09 | 567 / 647 | 15.42 / 8.66 | 4 / 4 / 1 | 0 | 77 / 38.5 | 0% | — |
| C10 | 563 / 666 | 17.44 / 16.04 | 0 / 0 / 0 | 0 | 76.7 / 36.7 | 0% | — |
| C12 | 674 / 102 | 13.83 / 8 | 5 / 5 / 5 | 0 | 104 / 24.8 | 2% | Flurry 5 |
| C13 | 674 / 130 | 15.02 / 9 | 10 / 10 / 10 | 0 | 104.7 / 24.3 | 0% | Flurry 5 |
| C15 | 500 / 0 | 12.7 / 8.94 | 6.1 / 6.1 / 6.1 | 0 | 59.1 / 0 | 0% | — |

## Declined cases

| Case | Character | Message |
|---|---|---|
| C11 | Restoration Shaman | Healing depends on your spells, so the armory can’t give it. |
| C14 | Holy Paladin | Healing depends on your spells, so the armory can’t give it. |
| C16 | Feral Druid | Cat and Bear Form damage doesn’t come from your weapon, so the armory can’t give it. |
| C17 | Restoration Druid | Healing depends on your spells, so the armory can’t give it. |
| C18 | Holy Priest | Healing depends on your spells, so the armory can’t give it. |
| C19 | Frost Mage | Spell damage depends on your spells, so the armory can’t give it. |
| C20 | Affliction Warlock | Spell damage depends on your spells, so the armory can’t give it. |

## Not counted

- Abilities and cooldowns (Death Wish, Blade Flurry, Rage of the Farseer).
- Procs that depend on the fight: Enrage, Vengeance, Deadly Aspects, Reckoning, weapon enchant and item procs.
- Creature-type bonuses (Improved Tracking), armor and armor-ignoring talents.

## Limits

- Sheet damage is whatever Blizzard saved for the character, so a temporary buff or stance at that moment is carried into the estimate.
- Extra attacks are added to the main hand only.
- No in-game damage meter reading has been compared. `forever.warcraftlogs.com` refused automated fetches.
- During the first run on 2026-12-08, one request for C06 returned 774 ranged AP instead of 737. Why is unknown.
