"""M6 stretch: on-the-way publish from the claim route (docs/SPEC.md Email (SNS), Flows item 7)."""
import json
import uuid
from datetime import datetime

import boto3
import pytest
from botocore.client import BaseClient
from conftest import KEY, call, check_invariant, get_need, seed_need

REGION = "ap-southeast-2"
SUBJECT = "Kambal Run: on the way"


@pytest.fixture
def shelters(table, monkeypatch):
    sns, sqs = boto3.client("sns", region_name=REGION), boto3.client("sqs", region_name=REGION)
    name = "s" + uuid.uuid4().hex[:8]
    arn = sns.create_topic(Name=name)["TopicArn"]
    url = sqs.create_queue(QueueName=name)["QueueUrl"]
    qarn = sqs.get_queue_attributes(QueueUrl=url, AttributeNames=["QueueArn"])["Attributes"]["QueueArn"]
    sns.subscribe(TopicArn=arn, Protocol="sqs", Endpoint=qarn)
    monkeypatch.setenv("SHELTERS_TOPIC_ARN", arn)

    def read():
        msgs = sqs.receive_message(QueueUrl=url, MaxNumberOfMessages=10).get("Messages", [])
        return [json.loads(m["Body"]) for m in msgs]
    return read


def claim(api, qty=10, need="N1"):
    return call(api, "POST /needs/{needId}/claims",
                {"volunteerId": "v1", "volunteerName": "Aman", "qty": qty}, path={"needId": need})


def test_publishes_one_message(api, table, shelters):
    seed_need(table)
    s, b = claim(api)
    assert s == 201
    msgs = shelters()
    assert len(msgs) == 1
    m = msgs[0]
    exp = datetime.fromisoformat(get_need(table)["claims"][b["claim"]["claimId"]]["expiresAt"])
    from common import timeutil
    t = exp.astimezone(timeutil.IST).strftime("%I:%M %p").lstrip("0")
    assert m["Subject"] == SUBJECT
    assert m["Message"] == f"Aman is bringing 10 blankets to Shelter B (simulated), expected by {t}."
    assert m["MessageAttributes"]["shelterId"] == {"Type": "String", "Value": "s1"}
    assert KEY not in json.dumps(m) and "@" not in m["Message"]
    check_invariant(table)


def test_409_and_404_publish_nothing(api, table, shelters):
    seed_need(table, total=30, remaining=5, pending=25)
    assert claim(api, qty=10)[0] == 409
    assert claim(api, need="NOPE")[0] == 404
    assert shelters() == []
    check_invariant(table)


@pytest.mark.parametrize("val", [None, ""])
def test_unset_or_empty_topic_still_201(api, table, shelters, monkeypatch, val):
    seed_need(table)
    if val is None:
        monkeypatch.delenv("SHELTERS_TOPIC_ARN")
    else:
        monkeypatch.setenv("SHELTERS_TOPIC_ARN", val)
    assert claim(api)[0] == 201
    assert shelters() == []
    check_invariant(table)


def _assert_claimed(table, b):
    c = get_need(table)["claims"][b["claim"]["claimId"]]
    assert c["status"] == "CLAIMED" and c.get("executionArn")
    check_invariant(table)


def test_nonexistent_topic_still_201(api, table, monkeypatch):
    seed_need(table)
    monkeypatch.setenv("SHELTERS_TOPIC_ARN", f"arn:aws:sns:{REGION}:123456789012:does-not-exist")
    s, b = claim(api)
    assert s == 201
    _assert_claimed(table, b)


def test_publish_raising_still_201(api, table, monkeypatch, shelters):
    seed_need(table)
    orig = BaseClient._make_api_call

    def fake(self, op, params):
        if op == "Publish":
            raise RuntimeError("boom")
        return orig(self, op, params)

    monkeypatch.setattr(BaseClient, "_make_api_call", fake)
    s, b = claim(api)
    assert s == 201
    _assert_claimed(table, b)
    assert shelters() == []
