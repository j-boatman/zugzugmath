#!/usr/bin/env python3
"""Pull every WoW Forever talent from Blizzard's API into data/talents.json.

Usage: python3 tools/talents.py [--region us] [--namespace static-...-forever-us]

Uses the same private keys as tools/armory_check.py (~/.config/zugzugmath/blizzard.env).
Re-run after each Forever patch; the output is committed. Stat tagging comes later
(see NOTEBOOK.md, "Design: what each talent point does to your stats").
"""
import argparse, json, pathlib, sys, time
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import armory_check as a  # noqa: E402

OUT = pathlib.Path(__file__).resolve().parent.parent / "data" / "talents.json"


def fetch(region, path, ns, tok, tries=4):
    for i in range(tries):
        try:
            s, d = a.get(region, path, ns, tok)
        except (OSError, TimeoutError):  # network blips (URLError is an OSError)
            time.sleep(1 + 2 * i)
            continue
        if s == 200:
            return d
        if s in (429, 500, 502, 503, 504):
            time.sleep(1 + 2 * i)
            continue
        raise SystemExit(f"{s} for {path}")
    raise SystemExit(f"gave up on {path}")


def path_of(href):
    return href.split(".com", 1)[1].split("?", 1)[0]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--region", default="us")
    ap.add_argument("--namespace", default="static-1.60.1_70399-forever-us")
    o = ap.parse_args()
    tok = a.token(o.region, *a.creds())
    get = lambda p: fetch(o.region, p, o.namespace, tok)

    ids = [t["id"] for t in get("/data/wow/talent/index")["talents"]]
    with ThreadPoolExecutor(4) as ex:
        details = list(ex.map(lambda i: get(f"/data/wow/talent/{i}"), ids))

    # Tree nodes give the order talents appear in each tree.
    order = {}
    for tree in get("/data/wow/talent-tree/index")["spec_talent_trees"]:
        nodes = get(path_of(tree["key"]["href"])).get("spec_talent_nodes", [])
        for n, node in enumerate(nodes):
            for r in node.get("ranks", []):
                tid = r.get("tooltip", {}).get("talent", {}).get("id")
                if tid:
                    order.setdefault(tid, n)

    talents = []
    for d in details:
        ranks = sorted(d.get("rank_descriptions", []), key=lambda r: r["rank"])
        talents.append({
            "id": d["id"],
            "name": d.get("spell", {}).get("name"),
            "spell_id": d.get("spell", {}).get("id"),
            "class": d.get("playable_class", {}).get("name"),
            "tree": d.get("playable_specialization", {}).get("name"),
            "order": order.get(d["id"]),
            "max_rank": len(ranks),
            "ranks": [r["description"] for r in ranks],
        })
    talents.sort(key=lambda t: (t["class"] or "", t["tree"] or "", t["order"] if t["order"] is not None else 999, t["name"] or ""))

    # About 185 index entries sit in no class tree (empty records, old or unused
    # talents). Keep their ids apart so the calculator never uses them.
    live = [t for t in talents if t["order"] is not None]
    unused = [{"id": t["id"], "name": t["name"]} for t in talents if t["order"] is None]
    OUT.write_text(json.dumps({
        "source": f"Blizzard API /data/wow/talent, namespace {o.namespace}",
        "count": len(live),
        "talents": live,
        "not_in_any_tree": unused,
    }, indent=1, ensure_ascii=False) + "\n")
    print(f"Wrote {len(live)} talents ({len(unused)} not in any tree) to {OUT}")


if __name__ == "__main__":
    main()
