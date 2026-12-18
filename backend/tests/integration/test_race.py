import json
import threading

from conftest import check_invariant, event, seed_need
from moto.dynamodb.models import DynamoDBBackend


def test_20_concurrent_claims_of_5_on_30(api, table, monkeypatch):
    # moto does not serialise UpdateItem's condition check + write; real DynamoDB does (per item), so emulate that.
    lock, orig = threading.Lock(), DynamoDBBackend.update_item

    def locked(*a, **k):
        with lock:
            return orig(*a, **k)

    monkeypatch.setattr(DynamoDBBackend, "update_item", locked)
    seed_need(table, total=30)
    results, barrier = [], threading.Barrier(20)

    def worker(i):
        ev = event("POST /needs/{needId}/claims",
                   {"volunteerId": f"v{i}", "volunteerName": f"V{i}", "qty": 5}, path={"needId": "N1"})
        barrier.wait()
        r = api(ev, None)
        results.append((r["statusCode"], json.loads(r["body"])))

    ts = [threading.Thread(target=worker, args=(i,)) for i in range(20)]
    [t.start() for t in ts]
    [t.join() for t in ts]
    codes = [c for c, _ in results]
    assert len(codes) == 20
    assert codes.count(201) == 6 and codes.count(409) == 14
    n = check_invariant(table)
    assert n["remaining"] == 0 and n["pending"] == 30 and n["delivered"] == 0
    assert sum(1 for c in n["claims"].values() if c["status"] == "CLAIMED") == 6
