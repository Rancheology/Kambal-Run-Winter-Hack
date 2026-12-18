"""M2 window loop: ClaimStart + Lapse Lambdas and the Api Delivered hook (from docs/SPEC.md, docs/API.md)."""
import json
import re
import uuid

import boto3
import pytest
from botocore.client import BaseClient
from botocore.exceptions import ClientError
from conftest import call, check_invariant, get_need, seed_need

REGION = "ap-southeast-2"
TOKEN = "tok-123"


@pytest.fixture
def sfn_calls(monkeypatch):
    """Record SendTaskSuccess/Failure (fake tokens are not valid in moto); delegate the rest."""
    class Calls(list):
        fail: dict

    calls, orig = Calls(), BaseClient._make_api_call
    fail = calls.fail = {}

    def fake(self, op, params):
        if op in ("SendTaskSuccess", "SendTaskFailure"):
            calls.append((op, params))
            if op in fail:
                raise ClientError({"Error": {"Code": fail[op], "Message": "x"}}, op)
            return {}
        return orig(self, op, params)

    monkeypatch.setattr(BaseClient, "_make_api_call", fake)
    return calls


@pytest.fixture
def alerts(table, monkeypatch):
    sns, sqs = boto3.client("sns", region_name=REGION), boto3.client("sqs", region_name=REGION)
    name = "t" + uuid.uuid4().hex[:8]
    arn = sns.create_topic(Name=name)["TopicArn"]
    url = sqs.create_queue(QueueName=name)["QueueUrl"]
    qarn = sqs.get_queue_attributes(QueueUrl=url, AttributeNames=["QueueArn"])["Attributes"]["QueueArn"]
    sns.subscribe(TopicArn=arn, Protocol="sqs", Endpoint=qarn)
    monkeypatch.setenv("ALERTS_TOPIC_ARN", arn)

    def read():
        msgs = sqs.receive_message(QueueUrl=url, MaxNumberOfMessages=10).get("Messages", [])
        return [json.loads(m["Body"]) for m in msgs]
    return read


def make_claim(api, qty=10, vid="v1", need="N1"):
    s, b = call(api, "POST /needs/{needId}/claims",
                {"volunteerId": vid, "volunteerName": "Aman", "qty": qty}, path={"needId": need})
    assert s == 201
    return b["claim"]["claimId"]


def deliver(api, cid, vid="v1", need="N1"):
    return call(api, "POST /needs/{needId}/claims/{claimId}/delivered", {"volunteerId": vid},
                path={"needId": need, "claimId": cid})


def start(cid, need="N1", token=TOKEN):
    from claim_start.handler import handler
    return handler({"needId": need, "claimId": cid, "taskToken": token}, None)


def lapse(cid, need="N1"):
    from lapse.handler import handler
    return handler({"needId": need, "claimId": cid, "timeoutSeconds": 120, "timeout": 120}, None)


def ops(calls):
    return [c[0] for c in calls]


# ---- ClaimStart
def test_claimstart_stores_token_and_waits(api, table, sfn_calls):
    seed_need(table)
    cid = make_claim(api)
    start(cid)
    assert get_need(table)["claims"][cid]["taskToken"] == TOKEN
    assert sfn_calls == []
    s, b = call(api, "GET /needs")
    assert s == 200 and "taskToken" not in json.dumps(b)
    check_invariant(table)


def test_claimstart_after_delivered_sends_success(api, table, sfn_calls):
    seed_need(table)
    cid = make_claim(api)
    assert deliver(api, cid)[0] == 200  # no token stored yet: nothing sent
    assert sfn_calls == []
    start(cid)
    assert ops(sfn_calls) == ["SendTaskSuccess"]
    assert sfn_calls[0][1]["taskToken"] == TOKEN
    check_invariant(table)


def test_claimstart_on_lapsed_sends_failure(api, table, sfn_calls, alerts):
    seed_need(table)
    cid = make_claim(api)
    assert lapse(cid) == {"lapsed": True}
    start(cid)
    assert ops(sfn_calls) == ["SendTaskFailure"]
    assert sfn_calls[0][1]["error"] == "ClaimNotOpen" and sfn_calls[0][1]["taskToken"] == TOKEN


def test_claimstart_missing_claim_and_need(table, sfn_calls):
    seed_need(table)
    start("nope")
    start("nope", need="NOPE")
    assert ops(sfn_calls) == ["SendTaskFailure", "SendTaskFailure"]
    assert all(c[1]["error"] == "ClaimNotOpen" for c in sfn_calls)
    assert "nope" not in get_need(table)["claims"]  # must not create a claim


# ---- Delivered hook
def test_delivered_after_claimstart_sends_success(api, table, sfn_calls):
    seed_need(table)
    cid = make_claim(api)
    start(cid)
    assert deliver(api, cid)[0] == 200
    assert ops(sfn_calls) == ["SendTaskSuccess"]
    assert sfn_calls[0][1]["taskToken"] == TOKEN
    n = check_invariant(table)
    assert n["delivered"] == 10 and n["pending"] == 0


@pytest.mark.parametrize("code", ["TaskTimedOut", "InvalidToken", "TaskDoesNotExist"])
def test_delivered_ignores_sfn_errors(api, table, sfn_calls, code):
    seed_need(table)
    cid = make_claim(api)
    start(cid)
    sfn_calls.fail["SendTaskSuccess"] = code
    s, _ = deliver(api, cid)
    assert s == 200
    assert get_need(table)["claims"][cid]["status"] == "DELIVERED"
    check_invariant(table)


# ---- Lapse
def test_lapse_claimed(api, table, alerts):
    seed_need(table, total=30, hours=3, item="blanket")
    cid = make_claim(api, 10)
    check_invariant(table)
    assert lapse(cid) == {"lapsed": True}
    n = check_invariant(table)
    assert n["remaining"] == 30 and n["pending"] == 0 and n["delivered"] == 0
    c = n["claims"][cid]
    assert c["status"] == "LAPSED" and c.get("lapsedAt")
    msgs = alerts()
    assert len(msgs) == 1
    assert msgs[0]["Subject"] == "Kambal Run: claim lapsed"
    m = msgs[0]["Message"]
    assert m.startswith("10 blankets for Shelter B (simulated) were not delivered in time and are open again.")
    assert "30 left, deadline " in m
    assert re.search(r"deadline \d{1,2}:\d{2} (AM|PM)\.?$", m)


def test_lapse_twice(api, table, alerts):
    seed_need(table)
    cid = make_claim(api)
    assert lapse(cid)["lapsed"] is True
    before = get_need(table)
    assert lapse(cid) == {"lapsed": False}
    after = check_invariant(table)
    for k in ("remaining", "pending", "delivered"):
        assert after[k] == before[k]
    assert len(alerts()) == 1


def test_lapse_after_delivered(api, table, alerts):
    seed_need(table)
    cid = make_claim(api)
    assert deliver(api, cid)[0] == 200
    assert lapse(cid) == {"lapsed": False}
    n = check_invariant(table)
    assert n["delivered"] == 10 and n["remaining"] == 20 and n["pending"] == 0
    assert n["claims"][cid]["status"] == "DELIVERED"
    assert alerts() == []


def test_delivered_after_lapse(api, table, alerts):
    seed_need(table)
    cid = make_claim(api)
    lapse(cid)
    s, b = deliver(api, cid)
    assert s == 409 and b["error"]["message"] == "This run lapsed and was reopened"
    n = check_invariant(table)
    assert n["remaining"] == 30 and n["delivered"] == 0


def test_invariant_through_mixed_steps(api, table, alerts, sfn_calls):
    seed_need(table, total=30)
    a, b, c = make_claim(api, 10, "v1"), make_claim(api, 10, "v2"), make_claim(api, 5, "v3")
    check_invariant(table)
    start(a), start(b)
    check_invariant(table)
    assert deliver(api, a)[0] == 200
    check_invariant(table)
    assert lapse(b)["lapsed"] is True
    check_invariant(table)
    assert lapse(a)["lapsed"] is False and lapse(c)["lapsed"] is True
    n = check_invariant(table)
    assert (n["remaining"], n["pending"], n["delivered"]) == (20, 0, 10)
