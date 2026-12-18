import json

import boto3
import pytest
from botocore.exceptions import ClientError
from conftest import KEY, call, check_invariant, seed_need

AUTH = {"x-coordinator-key": KEY}
UNAUTH = {"error": {"code": "UNAUTHORIZED", "message": "Unauthorized"}}


def claim(api, qty=10, vid="v1", name="Aman", need="N1"):
    return call(api, "POST /needs/{needId}/claims", {"volunteerId": vid, "volunteerName": name, "qty": qty},
                path={"needId": need})


def deliver(api, cid, vid="v1", need="N1"):
    return call(api, "POST /needs/{needId}/claims/{claimId}/delivered", {"volunteerId": vid},
                path={"needId": need, "claimId": cid})


def lapse(table, cid, qty, need="N1"):
    from common import timeutil as tu
    return table.update_item(
        Key={"pk": f"NEED#{need}", "sk": "META"},
        UpdateExpression="SET pending = pending - :q, remaining = remaining + :q, claims.#c.#s = :lapsed, claims.#c.lapsedAt = :now",
        ConditionExpression="claims.#c.#s = :claimed",
        ExpressionAttributeNames={"#c": cid, "#s": "status"},
        ExpressionAttributeValues={":q": qty, ":lapsed": "LAPSED", ":claimed": "CLAIMED",
                                   ":now": tu.iso(tu.now().replace(microsecond=0))},
    )


def draft(table, did="D1"):
    table.put_item(Item={"pk": f"DRAFT#{did}", "sk": "META", "draftId": did, "shelterId": "s1",
                         "originalText": "x", "result": None, "createdAt": "x", "ttl": 9999999999})


def approve_body(**kw):
    n = {"item": "blanket", "itemLabel": "Blankets", "quantity": 40, "forWhom": None,
         "deadline": "2099-12-19T22:00:00+05:30"}
    n.update(kw)
    return {"draftId": "D1", "needs": [n]}


# ---- POST /needs
def test_post_needs_requires_key(api, table):
    draft(table)
    s, b = call(api, "POST /needs", approve_body())
    assert (s, b) == (401, UNAUTH)
    s, b = call(api, "POST /needs", approve_body(), headers={"x-coordinator-key": "wrong"})
    assert (s, b) == (401, UNAUTH)


def test_post_needs_creates(api, table):
    draft(table)
    s, b = call(api, "POST /needs", approve_body(), headers=AUTH)
    assert s == 201
    n = b["needs"][0]
    assert n["total"] == n["remaining"] == 40 and n["pending"] == n["delivered"] == 0
    assert n["shelterName"] == "Shelter B (simulated)" and n["shelterArea"] == "Nizamuddin"
    assert n["status"] == "OPEN" and "pk" not in n
    check_invariant(table, n["needId"])


def test_post_needs_missing_draft_404(api, table):
    s, _b = call(api, "POST /needs", {**approve_body(), "draftId": "NOPE"}, headers=AUTH)
    assert s == 404


def test_post_needs_bad_json_and_unknown_fields(api, table):
    draft(table)
    s, b = call(api, "POST /needs", raw_body="{not json", headers=AUTH)
    assert s == 400 and b["error"]["code"] == "BAD_REQUEST"
    body = approve_body()
    body["bogus"] = 1
    assert call(api, "POST /needs", body, headers=AUTH)[0] == 400
    assert call(api, "POST /needs", approve_body(quantity=501), headers=AUTH)[0] == 400


def test_unknown_route_404(api):
    s, b = call(api, "GET /nothing")
    assert s == 404 and b["error"]["code"] == "NOT_FOUND"


# ---- GET
def test_get_needs_sorted_and_clean(api, table):
    seed_need(table, "A", hours=5)
    seed_need(table, "B", hours=1, claims={"C": {"claimId": "C", "taskToken": "S", "status": "CLAIMED",
                                                  "qty": 5, "volunteerId": "v"}}, pending=5)
    seed_need(table, "OLD", night="2000-01-01")
    s, b = call(api, "GET /needs")
    assert s == 200 and [n["needId"] for n in b] == ["B", "A"]
    assert all("status" in n for n in b)
    assert "taskToken" not in json.dumps(b)


def test_get_needs_night_param(api, table):
    seed_need(table, "OLD", night="2000-01-01")
    _s, b = call(api, "GET /needs", query={"night": "2000-01-01"})
    assert [n["needId"] for n in b] == ["OLD"]


def test_get_shelters(api, table):
    table.put_item(Item={"pk": "SHELTER#s0", "sk": "META", "shelterId": "s0", "name": "Shelter A (simulated)",
                         "area": "Kashmere Gate", "caretakerEmail": "c@example.org", "simulated": True})
    s, b = call(api, "GET /shelters")
    assert s == 200
    assert [x["name"] for x in b] == ["Shelter A (simulated)", "Shelter B (simulated)"]
    assert set(b[0]) == {"shelterId", "name", "area"}


def test_uncovered(api, table):
    assert call(api, "GET /uncovered") == (200, [])
    seed_need(table, "A", remaining=0, pending=30)
    seed_need(table, "B", hours=2, item="quilt")
    seed_need(table, "C", hours=1, item="cap", total=10)
    s, b = call(api, "GET /uncovered")
    assert s == 200 and len(b) == 1
    ids = [n["needId"] for n in b[0]["needs"]]
    assert ids == ["C", "B"] and "A" not in ids
    assert b[0]["shelter"]["shelterId"] == "s1"
    assert all(n["remaining"] > 0 and "minutesLeft" in n for n in b[0]["needs"])


# ---- claims
def test_claim_ok(api, table):
    seed_need(table)
    s, b = claim(api, 10)
    assert s == 201
    assert b["claim"]["status"] == "CLAIMED" and "taskToken" not in b["claim"]
    assert b["need"]["remaining"] == 20 and b["need"]["pending"] == 10
    n = check_invariant(table)
    assert n["remaining"] == 20 and n["pending"] == 10
    sfn = boto3.client("stepfunctions", region_name="ap-southeast-2")
    import os
    ex = sfn.list_executions(stateMachineArn=os.environ["STATE_MACHINE_ARN"])["executions"]
    cid = b["claim"]["claimId"]
    assert cid in [e["name"] for e in ex]
    e = next(e for e in ex if e["name"] == cid)
    assert json.loads(sfn.describe_execution(executionArn=e["executionArn"])["input"]) == {
        "needId": "N1", "claimId": cid, "timeoutSeconds": 120}


def test_claim_not_enough(api, table):
    seed_need(table)
    claim(api, 10)
    s, b = claim(api, 25, vid="v2")
    assert s == 409 and b["error"]["code"] == "NOT_ENOUGH_LEFT" and b["error"]["remaining"] == 20
    check_invariant(table)


def test_claim_missing_need(api, table):
    s, _b = claim(api, 1, need="NOPE")
    assert s == 404


def test_claim_validation(api, table):
    seed_need(table)
    assert claim(api, 0)[0] == 400
    assert claim(api, 501)[0] == 400
    assert call(api, "POST /needs/{needId}/claims", {"volunteerId": "v", "volunteerName": "A", "qty": 1, "x": 1},
                path={"needId": "N1"})[0] == 400
    check_invariant(table)


def test_claim_startexecution_failure_undoes(api, table, monkeypatch):
    from botocore.client import BaseClient
    real = BaseClient._make_api_call

    def fake(self, op, params):
        if op == "StartExecution":
            raise ClientError({"Error": {"Code": "ServiceUnavailable", "Message": "x"}}, op)
        return real(self, op, params)

    monkeypatch.setattr(BaseClient, "_make_api_call", fake)
    seed_need(table)
    s, b = claim(api, 10)
    assert s == 503 and b["error"]["code"] == "SERVICE_UNAVAILABLE"
    n = check_invariant(table)
    assert n["remaining"] == 30 and n["pending"] == 0
    assert [c["status"] for c in n["claims"].values()] == ["LAPSED"]


# ---- delivered / lapse
def test_delivered_owner(api, table):
    seed_need(table)
    cid = claim(api, 10)[1]["claim"]["claimId"]
    s, b = deliver(api, cid)
    assert s == 200 and b["claim"]["status"] == "DELIVERED"
    n = check_invariant(table)
    assert n["pending"] == 0 and n["delivered"] == 10 and n["remaining"] == 20


def test_delivered_wrong_volunteer(api, table):
    seed_need(table)
    cid = claim(api, 10)[1]["claim"]["claimId"]
    s, _b = deliver(api, cid, vid="other")
    assert s == 403
    n = check_invariant(table)
    assert n["pending"] == 10 and n["delivered"] == 0


def test_delivered_missing(api, table):
    seed_need(table)
    assert deliver(api, "NOPE")[0] == 404
    assert deliver(api, "NOPE", need="NONEED")[0] == 404


def test_delivered_twice(api, table):
    seed_need(table)
    cid = claim(api, 10)[1]["claim"]["claimId"]
    deliver(api, cid)
    s, b = deliver(api, cid)
    assert s == 409 and b["error"]["code"] == "CLAIM_NOT_OPEN" and b["error"]["status"] == "DELIVERED"
    n = check_invariant(table)
    assert n["delivered"] == 10


def test_delivered_after_lapse(api, table):
    seed_need(table)
    cid = claim(api, 10)[1]["claim"]["claimId"]
    lapse(table, cid, 10)
    n = check_invariant(table)
    assert n["remaining"] == 30 and n["pending"] == 0
    s, b = deliver(api, cid)
    assert s == 409 and b["error"]["code"] == "CLAIM_NOT_OPEN"
    assert b["error"]["message"] == "This run lapsed and was reopened" and b["error"]["status"] == "LAPSED"
    n = check_invariant(table)
    assert n["remaining"] == 30 and n["delivered"] == 0


def test_lapse_after_delivered_does_nothing(api, table):
    seed_need(table)
    cid = claim(api, 10)[1]["claim"]["claimId"]
    deliver(api, cid)
    with pytest.raises(ClientError) as ei:
        lapse(table, cid, 10)
    assert ei.value.response["Error"]["Code"] == "ConditionalCheckFailedException"
    n = check_invariant(table)
    assert n["delivered"] == 10 and n["remaining"] == 20 and n["pending"] == 0


def test_reclaim_after_lapse(api, table):
    seed_need(table)
    cid = claim(api, 30)[1]["claim"]["claimId"]
    assert claim(api, 1, vid="v2")[0] == 409
    lapse(table, cid, 30)
    assert claim(api, 30, vid="v2")[0] == 201
    n = check_invariant(table)
    assert n["remaining"] == 0 and n["pending"] == 30


# ---- GET /claims
def test_get_claims_by_volunteer(api, table):
    seed_need(table)
    claim(api, 5, vid="v1")
    claim(api, 5, vid="v2", name="Fatima")
    claim(api, 5, vid="v1")
    s, b = call(api, "GET /claims", query={"volunteer": "v1"})
    assert s == 200 and len(b) == 2
    assert all(x["claim"]["volunteerId"] == "v1" and x["need"]["needId"] == "N1" for x in b)
    assert b[0]["claim"]["claimedAt"] >= b[1]["claim"]["claimedAt"]
    assert "taskToken" not in json.dumps(b)
    assert call(api, "GET /claims", query={"volunteer": "nobody"}) == (200, [])


def test_get_claims_missing_param(api, table):
    assert call(api, "GET /claims")[0] == 400
