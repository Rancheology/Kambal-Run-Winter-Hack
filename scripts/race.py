"""Deployed race proof: many claims at once on one need. Usage: race.py --api URL [--claims 20 --qty 5 --total 30]."""
import argparse
import json
import os
import sys
import threading
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from seed import (  # seed puts backend/src on sys.path
    get_table,
    iso,
    need_item,
    now,
    resolve_deadline,
)

NAMES = ["Aman", "Fatima", "Ravi", "Sneha", "Joseph"]


def call(url, body):
    """Never raises: returns (status or 0, json dict)."""
    req = urllib.request.Request(url, json.dumps(body).encode(), {"content-type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.load(e)
        except ValueError:
            return e.code, {}
    except (urllib.error.URLError, ValueError, OSError):
        return 0, {}


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--api", default=os.environ.get("KR_API_URL"))
    p.add_argument("--claims", type=int, default=20)
    p.add_argument("--qty", type=int, default=5)
    p.add_argument("--total", type=int, default=30)
    a = p.parse_args()
    if not a.api:
        sys.exit("need --api or KR_API_URL")
    api = a.api.rstrip("/")
    t = now()
    table = get_table()
    item = need_item(t, "shelter-a", "blanket", "Blankets", a.total, None,
                     iso(resolve_deadline("23:00", t)), "race test", "english")
    nid, key = item["needId"], {"pk": item["pk"], "sk": "META"}
    table.put_item(Item=item)
    barrier = threading.Barrier(a.claims)

    def claim(i):
        vid = f"race-{i}"
        body = {"volunteerId": vid, "volunteerName": f"{NAMES[i % 5]} {i}", "qty": a.qty}
        barrier.wait()
        return vid, call(f"{api}/needs/{nid}/claims", body)

    won, refused, bad = [], 0, 0
    try:
        with ThreadPoolExecutor(max_workers=a.claims) as pool:
            results = list(pool.map(claim, range(a.claims)))
        won = [(v, r[1]["claim"]["claimId"]) for v, r in results if r[0] == 201]
        refused = sum(1 for _, r in results if r[0] == 409)
        n = table.get_item(Key=key)["Item"]
        inv = n["remaining"] + n["pending"] + n["delivered"] == n["total"]
        ok = len(won) == a.total // a.qty and refused == a.claims - len(won) and inv
        print(f"need {nid}: total {a.total}, claims sent {a.claims} of {a.qty}")
        print(f"won {len(won)}, refused (409) {refused}, other {a.claims - len(won) - refused}")
        print(f"remaining {n['remaining']}, pending {n['pending']}, delivered {n['delivered']}")
        print("invariant held:", "yes" if inv else "no")
    finally:
        # Deliver every won claim so no lapse emails fire.
        for vid, cid in won:
            status, _ = call(f"{api}/needs/{nid}/claims/{cid}/delivered", {"volunteerId": vid})
            if status != 200:
                bad += 1
                print(f"deliver of {cid} returned {status}")
    n = table.get_item(Key=key)["Item"]
    print(f"after delivery: remaining {n['remaining']}, pending {n['pending']}, delivered {n['delivered']}")
    sys.exit(0 if ok and not bad else 1)


if __name__ == "__main__":
    main()
