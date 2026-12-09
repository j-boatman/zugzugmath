#!/usr/bin/env python3
"""Pull equippable WoW Forever items from Blizzard's static game data into data/items_blizzard.json (the base for tools/merge_items.py).

Usage: python3 tools/items.py [--region us] [--namespace static-...-forever-us] [--max-id 400000]

Uses tools/armory_check.py's access rules: the local Blizzard key if
~/.config/zugzugmath/blizzard.env exists, otherwise the armory Worker's /api passthrough
(ZZM_PROXY=off requires the key). Re-run after each Forever patch; the output is committed.

Blizzard's static data is incomplete for Forever (many items worn by real characters, such
as Outlaw Sabre, return 404), so the file records how many items were found and
data/items_blizzard.json is a catalog of what Blizzard lists, not of everything in the game.
"""
import argparse, json, pathlib, sys, time, urllib.parse, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import armory_check as a  # noqa: E402

OUT = pathlib.Path(__file__).resolve().parent.parent / "data" / "items_blizzard.json"


class Api:
    def __init__(self, region, namespace):
        self.region, self.ns = region, namespace
        self.tok = a.token(region, *a.creds())

    def get(self, path, extra=None, tries=5):
        q = {"namespace": self.ns, "locale": "en_US", **(extra or {})}
        qs = urllib.parse.urlencode(q)
        for i in range(tries):
            if self.tok is None:
                req = urllib.request.Request(f"{a.PROXY}{path}?{qs}", headers={"User-Agent": "zugzugmath-tools"})
            else:
                req = urllib.request.Request(f"https://{self.region}.api.blizzard.com{path}?{qs}",
                                             headers={"Authorization": f"Bearer {self.tok}"})
            try:
                with urllib.request.urlopen(req, timeout=30) as r:
                    return r.status, json.load(r)
            except urllib.error.HTTPError as e:
                if e.code == 404:
                    return 404, None
                if e.code not in (429, 500, 502, 503, 504):
                    raise SystemExit(f"{e.code} for {path}?{qs}")
            except (OSError, TimeoutError, ValueError):
                pass
            time.sleep(1 + 2 * i)
        raise SystemExit(f"gave up on {path}?{qs}")


def text(x):
    return x.get("en_US") if isinstance(x, dict) else x


def search(api, lo, hi, page=1, size=100):
    _, d = api.get("/data/wow/search/item", {"id": f"[{lo},{hi}]", "orderby": "id", "_pageSize": size, "_page": page})
    return d


def crawl(api, lo, hi, found):
    """Collect search rows for ids in [lo, hi]; split a window if the 1,000-result cap would hide items."""
    probe = search(api, lo, hi, size=1)
    count = probe.get("pageCount", 0)  # with pageSize 1 this is the result count (capped at 1000)
    if count == 0:
        return
    if count >= 1000 and hi > lo:
        mid = (lo + hi) // 2
        crawl(api, lo, mid, found)
        crawl(api, mid + 1, hi, found)
        return
    page, pages = 1, 1
    while page <= pages:
        d = search(api, lo, hi, page)
        pages = d.get("pageCount", 1)
        for r in d.get("results", []):
            found[r["data"]["id"]] = r["data"]
        page += 1


def equippable(row):
    it = (row.get("inventory_type") or {}).get("type")
    return row.get("is_equippable") and it not in (None, "NON_EQUIP", "BAG", "QUIVER", "AMMO")


def compact(d):
    p = d.get("preview_item", {})
    rec = {
        "id": d["id"],
        "n": text(d.get("name")),
        "q": (d.get("quality") or {}).get("type"),
        "lvl": d.get("level"),
        "req": d.get("required_level") or 0,
        "slot": (d.get("inventory_type") or {}).get("type"),
        "cls": text((d.get("item_subclass") or {}).get("name")),
    }
    if (p.get("armor") or {}).get("value"):
        rec["armor"] = p["armor"]["value"]
    st = {s["type"]["type"]: s["value"] for s in p.get("stats", []) if s.get("type") and s.get("value")}
    if st:
        rec["stats"] = st
    w = p.get("weapon")
    if w:
        rec["wdps"] = round(w.get("dps", {}).get("value", 0), 2)
        rec["spd"] = w.get("attack_speed", {}).get("value")
        rec["dmg"] = [w.get("damage", {}).get("min_value"), w.get("damage", {}).get("max_value")]
    fx = [s.get("description") for s in p.get("spells", []) if s.get("description")]
    if fx:
        rec["fx"] = fx
    return rec


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--region", default="us")
    ap.add_argument("--namespace", default="static-1.60.1_70399-forever-us")
    ap.add_argument("--max-id", type=int, default=400000)
    ap.add_argument("--threads", type=int, default=6)
    o = ap.parse_args()
    api = Api(o.region, o.namespace)

    found = {}
    crawl(api, 1, o.max_id, found)
    gear = [r for r in found.values() if equippable(r)]
    print(f"{len(found)} items listed, {len(gear)} equippable", file=sys.stderr)

    def one(r):
        s, d = api.get(f"/data/wow/item/{r['id']}")
        return compact(d) if s == 200 else None

    with ThreadPoolExecutor(o.threads) as ex:
        recs = list(ex.map(one, gear))
    items = sorted((x for x in recs if x), key=lambda x: x["id"])
    out = {
        "namespace": o.namespace,
        "listed": len(found),
        "equippable": len(gear),
        "detailed": len(items),
        "note": "Blizzard's static data for Forever is incomplete: some items worn by real characters return 404.",
        "items": items,
    }
    OUT.write_text(json.dumps(out, separators=(",", ":"), ensure_ascii=False) + "\n")
    print(f"Wrote {len(items)} items to {OUT} ({OUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
