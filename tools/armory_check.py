#!/usr/bin/env python3
"""Check what Blizzard's API returns for a WoW Forever character.

Usage: python3 tools/armory_check.py "Name Surname" [--region us] [--save DIR]

Reads BLIZZARD_CLIENT_ID and BLIZZARD_CLIENT_SECRET from
~/.config/zugzugmath/blizzard.env (never from the repo) and never prints them.
Without that file (for example in a cloud session) it goes through the armory
Worker's read-only /api passthrough, which holds the key. Set ZZM_PROXY to override
the Worker address, or ZZM_PROXY=off to require the local key.
The Forever namespaces are community findings, not documented by Blizzard.
"""
import argparse, base64, json, os, pathlib, sys, urllib.error, urllib.parse, urllib.request

PROXY = os.environ.get("ZZM_PROXY", "https://zugzugmath-armory.zugzugmath.workers.dev/api")
ENV = pathlib.Path(os.environ.get("ZZM_BLIZZARD_ENV", "~/.config/zugzugmath/blizzard.env")).expanduser()


def creds():
    vals = {}
    if ENV.exists():
        for line in ENV.read_text().splitlines():
            if "=" in line and not line.lstrip().startswith("#"):
                k, v = line.split("=", 1)
                vals[k.strip()] = v.strip().strip('"').strip("'")
    cid, sec = vals.get("BLIZZARD_CLIENT_ID"), vals.get("BLIZZARD_CLIENT_SECRET")
    if not cid or not sec:
        if PROXY != "off":
            return None, None  # use the Worker passthrough
        sys.exit(f"Put BLIZZARD_CLIENT_ID and BLIZZARD_CLIENT_SECRET in {ENV}")
    return cid, sec


def token(region, cid, sec):
    if cid is None:
        return None
    host = "oauth.battlenet.com.cn" if region == "cn" else "oauth.battle.net"
    req = urllib.request.Request(
        f"https://{host}/token",
        data=b"grant_type=client_credentials",
        headers={"Authorization": "Basic " + base64.b64encode(f"{cid}:{sec}".encode()).decode()},
    )
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.load(r)["access_token"]


def get(region, path, namespace, tok):
    q = urllib.parse.urlencode({"namespace": namespace, "locale": "en_US"})
    if tok is None:
        req = urllib.request.Request(f"{PROXY}{path}?{q}", headers={"User-Agent": "zugzugmath-tools"})
    else:
        req = urllib.request.Request(f"https://{region}.api.blizzard.com{path}?{q}",
                                     headers={"Authorization": f"Bearer {tok}"})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        return e.code, None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("character", help='"Name Surname" or name-surname')
    ap.add_argument("--region", default="us")
    ap.add_argument("--save", help="folder to write the JSON responses to")
    a = ap.parse_args()
    slug = "-".join(a.character.lower().split())
    tok = token(a.region, *creds())
    ns = f"profile-forever-{a.region}"
    base = f"/profile/wow/character/{urllib.parse.quote(slug)}"
    out = pathlib.Path(a.save) if a.save else None
    if out:
        out.mkdir(parents=True, exist_ok=True)
    for name, path in [("profile", base), ("equipment", base + "/equipment"),
                       ("statistics", base + "/statistics"), ("specializations", base + "/specializations")]:
        status, body = get(a.region, path, ns, tok)
        keys = ", ".join(sorted(body)[:25]) if isinstance(body, dict) else "-"
        print(f"{name:16} {status}  {keys}")
        if out and body is not None:
            (out / f"{name}.json").write_text(json.dumps(body, indent=2))


if __name__ == "__main__":
    main()
