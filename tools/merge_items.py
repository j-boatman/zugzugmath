#!/usr/bin/env python3
"""Merge three item sources into web/items.json, the list behind the Compare items search box.

  python3 tools/merge_items.py --marantle PATH/Data/Items.lua --foreverbot PATH/wow_forever.db

Sources (get them with `git clone --depth 1`; both are MIT licensed, credited in NOTICE.md):
  data/items_blizzard.json   Blizzard's static data, from tools/items.py (structured stats, base list)
  Marantle/ForeverGearDatabase  Data/Items.lua: game-client item tables, build 1.60.1.71309; newest items,
                             and hit/crit/dodge as percents
  ForeverbotDev/Foreverbot   wow_forever.db: 27k items; armor, weapon damage, DPS and speed

Precedence per field: Blizzard, then Marantle, then Foreverbot. Each record has `src` letters (b, m, f)
for where its fields came from. Ratings from Blizzard are converted to percents with the rates measured
on items that appear in both Blizzard's list and Marantle's (see RATE): hit 10, crit 14, dodge 12,
parry 15, block 5, expertise 10 rating per 1%; defense rating is 1 per Defense point.
"""
import argparse, json, pathlib, re, sqlite3

ROOT = pathlib.Path(__file__).resolve().parent.parent
RATE = {"HIT_RATING": ("hit", 10), "CRIT_RATING": ("crit", 14), "DODGE_RATING": ("dodge", 12),
        "PARRY_RATING": ("parry", 15), "BLOCK_RATING": ("block", 5), "EXPERTISE_RATING": ("expertise", 10),
        "DEFENSE_SKILL_RATING": ("def", 1)}
SLOT = {"Head": "HEAD", "Neck": "NECK", "Shoulder": "SHOULDER", "Back": "CLOAK", "Chest": "CHEST", "Wrist": "WRIST",
        "Hands": "HAND", "Waist": "WAIST", "Legs": "LEGS", "Feet": "FEET", "Finger": "FINGER", "Trinket": "TRINKET",
        "One-Hand": "WEAPON", "Main Hand": "WEAPONMAINHAND", "Off Hand": "WEAPONOFFHAND", "Two-Hand": "TWOHWEAPON",
        "Ranged": "RANGED", "Shield": "SHIELD", "Held In Off-hand": "HOLDABLE", "Thrown": "THROWN", "Relic": "RELIC"}
QUALITY = {0: "POOR", 1: "COMMON", 2: "UNCOMMON", 3: "RARE", 4: "EPIC", 5: "LEGENDARY"}
# Marantle's short stat names -> Blizzard stat types
MSTAT = {"Sta": "STAMINA", "Str": "STRENGTH", "Agi": "AGILITY", "Int": "INTELLECT", "Spi": "SPIRIT",
         "AP": "ATTACK_POWER", "RAP": "RANGED_ATTACK_POWER", "SP": "SPELL_POWER", "SpellDmg": "SPELL_DAMAGE_DONE",
         "Healing": "SPELL_HEALING_DONE", "Mp5": "MANA_REGENERATION", "Hp5": "HEALTH_REGEN", "Pen": "SPELL_PENETRATION",
         "BlockVal": "BLOCK_VALUE", "FireRes": "FIRE_RESISTANCE", "NatureRes": "NATURE_RESISTANCE",
         "ShadowRes": "SHADOW_RESISTANCE", "FrostRes": "FROST_RESISTANCE", "ArcaneRes": "ARCANE_RESISTANCE"}
MPCT = {"Crit": "crit", "Hit": "hit", "Dodge": "dodge", "Parry": "parry", "Block": "block", "Expertise": "expertise"}
FSTAT = {"Stamina": "STAMINA", "Strength": "STRENGTH", "Agility": "AGILITY", "Intellect": "INTELLECT", "Spirit": "SPIRIT",
         "Attack Power": "ATTACK_POWER", "Fire Resistance": "FIRE_RESISTANCE", "Nature Resistance": "NATURE_RESISTANCE",
         "Shadow Resistance": "SHADOW_RESISTANCE", "Frost Resistance": "FROST_RESISTANCE",
         "Arcane Resistance": "ARCANE_RESISTANCE"}
TOK = re.compile(r'"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?|nil|true|false')


def num(x):
    x = float(x)
    return int(x) if x == int(x) else round(x, 2)


def from_blizzard(r):
    out = {k: r[k] for k in ("id", "n", "q", "lvl", "req", "slot", "cls", "armor", "wdps", "spd", "dmg", "fx") if r.get(k) not in (None, [], "")}
    stats, pct = {}, {}
    for k, v in (r.get("stats") or {}).items():
        if k in RATE:
            name, per = RATE[k]
            pct[name] = round(v / per, 2) if per != 1 else v
        elif not k.startswith("BONUS_STAT") or k.endswith("DAMAGE_DONE"):
            stats[k] = v
    if stats:
        out["stats"] = stats
    if pct:
        out["pct"] = pct
    out["src"] = "b"
    return out


def read_marantle(path):
    rows = {}
    for line in pathlib.Path(path).read_text().splitlines():
        if not re.match(r"^\s*\{\s*\d+,", line):
            continue
        v = TOK.findall(line)
        s = lambda i: v[i].strip('"')
        slot = SLOT.get(s(4))
        if not slot:
            continue
        stats, pct = {}, {}
        for val, p, word in re.findall(r"([+-]\d+(?:\.\d+)?)(%?) ([A-Za-z0-9]+)", s(8)):
            if p and word in MPCT:
                pct[MPCT[word]] = num(val)
            elif word == "Def":
                pct["def"] = num(val)
            elif not p and word in MSTAT:
                stats[MSTAT[word]] = num(val)
        rec = {"id": int(v[0]), "n": s(1).replace('\\"', '"'), "q": QUALITY.get(int(v[2])), "lvl": int(v[7]),
               "req": int(v[6]), "slot": slot, "cls": s(5), "stats": stats, "pct": pct, "src": "m"}
        if len(v) > 15 and v[15].isdigit() and int(v[15]) > 0 and "Damage" not in s(8):
            rec["spd"] = int(v[15])  # Marantle's speed field; its damage text is Era's, so no wdps from here
        rows[rec["id"]] = {k: x for k, x in rec.items() if x not in (None, {}, "")}
    return rows


def read_foreverbot(path):
    rows = {}
    con = sqlite3.connect(path)
    q = "select id,name,quality,item_level,req_level,slot,item_type,stats,dps,speed from items where forever_status='live'"
    for i, n, ql, il, rl, sl, ty, st, dps, spd in con.execute(q):
        slot = SLOT.get(sl)
        if not slot:
            continue
        rec = {"id": i, "n": n, "q": (ql or "").upper() or None, "lvl": il, "req": rl or 0, "slot": slot, "cls": ty, "src": "f"}
        stats = {}
        for part in re.split(r",\s*", st or ""):
            m = re.match(r"^([+-]?\d+(?:\.\d+)?) (Armor)$", part)
            if m:
                rec["armor"] = num(m.group(1))
                continue
            m = re.match(r"^([+-]\d+(?:\.\d+)?) ([A-Za-z ]+)$", part)
            if m and m.group(2) in FSTAT:
                stats[FSTAT[m.group(2)]] = num(m.group(1))
        if stats:
            rec["stats"] = stats
        m = re.search(r"(\d+) - (\d+) Damage", st or "")
        if dps and m:
            rec["wdps"], rec["spd"], rec["dmg"] = round(dps, 2), round(spd * 1000), [int(m.group(1)), int(m.group(2))]
        rows[i] = {k: x for k, x in rec.items() if x not in (None, "")}
    return rows


def merge(sources):
    """sources: list of dicts id->record, highest precedence first. Fields come from the first source that has them."""
    ids = sorted(set().union(*sources))
    out = []
    for i in ids:
        rec, src = {}, ""
        for s in sources:
            r = s.get(i)
            if not r:
                continue
            took = False
            for k, v in r.items():
                if k == "src":
                    continue
                if k in ("stats", "pct"):
                    if k not in rec and v:
                        rec[k] = dict(v)
                        took = True
                elif k not in rec:
                    rec[k] = v
                    took = True
            if took:
                src += r["src"]
        rec["src"] = src
        out.append(rec)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--blizzard", default=str(ROOT / "data" / "items_blizzard.json"))
    ap.add_argument("--marantle", required=True, help="ForeverGearDatabase Data/Items.lua")
    ap.add_argument("--foreverbot", required=True, help="Foreverbot wow_forever.db")
    ap.add_argument("--out", default=str(ROOT / "web" / "items.json"))
    o = ap.parse_args()
    base = json.load(open(o.blizzard))
    b = {r["id"]: from_blizzard(r) for r in base["items"]}
    m, f = read_marantle(o.marantle), read_foreverbot(o.foreverbot)
    items = merge([b, m, f])
    only = lambda s: sum(1 for r in items if r["src"] == s)
    doc = {
        "namespace": base["namespace"],
        "sources": {"b": "Blizzard static data (tools/items.py)", "m": "Marantle/ForeverGearDatabase (MIT)", "f": "ForeverbotDev/Foreverbot (MIT)"},
        "rates": {k: v[1] for k, v in RATE.items()},
        "counts": {"items": len(items), "blizzard": len(b), "marantle": len(m), "foreverbot": len(f),
                   "only_marantle": only("m"), "only_foreverbot": only("f")},
        "items": items,
    }
    out = pathlib.Path(o.out)
    out.write_text(json.dumps(doc, separators=(",", ":"), ensure_ascii=False) + "\n")
    print(f"Wrote {len(items)} items to {out} ({out.stat().st_size // 1024} KB); {doc['counts']}")


if __name__ == "__main__":
    main()
