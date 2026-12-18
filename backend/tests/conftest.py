"""Shared fixtures. Env is set before any handler import (clients are lazy)."""
import json
import os

os.environ.update(
    TABLE_NAME="kambal-run",
    REGION="ap-southeast-2",
    AWS_DEFAULT_REGION="ap-southeast-2",
    AWS_ACCESS_KEY_ID="testing",
    AWS_SECRET_ACCESS_KEY="testing",
    AWS_SESSION_TOKEN="testing",
    DEMO_MODE="true",
    DEMO_TIMEOUT_SECONDS="120",
    COORDINATOR_KEY="test-coordinator-key",
)

import boto3
import pytest
from moto import mock_aws

KEY = "test-coordinator-key"
SFN_DEF = json.dumps({"StartAt": "P", "States": {"P": {"Type": "Pass", "End": True}}})


@pytest.fixture(scope="session", autouse=True)
def _moto():
    with mock_aws():
        sfn = boto3.client("stepfunctions", region_name="ap-southeast-2")
        arn = sfn.create_state_machine(
            name="ClaimWindow", definition=SFN_DEF,
            roleArn="arn:aws:iam::123456789012:role/dummy",
        )["stateMachineArn"]
        os.environ["STATE_MACHINE_ARN"] = arn
        yield


def _make_table():
    ddb = boto3.resource("dynamodb", region_name="ap-southeast-2")
    t = ddb.Table("kambal-run")
    try:
        t.delete()
        t.wait_until_not_exists()
    except ddb.meta.client.exceptions.ResourceNotFoundException:
        pass
    return ddb.create_table(
        TableName="kambal-run",
        AttributeDefinitions=[{"AttributeName": n, "AttributeType": "S"}
                              for n in ("pk", "sk", "gsi1pk", "gsi1sk")],
        KeySchema=[{"AttributeName": "pk", "KeyType": "HASH"},
                   {"AttributeName": "sk", "KeyType": "RANGE"}],
        GlobalSecondaryIndexes=[{
            "IndexName": "gsi1",
            "KeySchema": [{"AttributeName": "gsi1pk", "KeyType": "HASH"},
                          {"AttributeName": "gsi1sk", "KeyType": "RANGE"}],
            "Projection": {"ProjectionType": "ALL"},
            "ProvisionedThroughput": {"ReadCapacityUnits": 5, "WriteCapacityUnits": 5},
        }],
        ProvisionedThroughput={"ReadCapacityUnits": 5, "WriteCapacityUnits": 5},
    )


@pytest.fixture
def table(_moto):
    t = _make_table()
    t.put_item(Item={
        "pk": "SHELTER#s1", "sk": "META", "shelterId": "s1",
        "name": "Shelter B (simulated)", "area": "Nizamuddin", "city": "Delhi",
        "caretakerEmail": "caretaker@example.org", "simulated": True,
    })
    return t


@pytest.fixture
def api(table):
    from api import handler as h
    return h.handler


def event(route, body=None, path=None, query=None, headers=None, raw_body=None):
    return {
        "routeKey": route,
        "pathParameters": path or None,
        "queryStringParameters": query or None,
        "headers": {k.lower(): v for k, v in (headers or {}).items()},
        "body": raw_body if raw_body is not None else (json.dumps(body) if body is not None else None),
        "isBase64Encoded": False,
    }


def call(handler, *a, **kw):
    r = handler(event(*a, **kw), None)
    return r["statusCode"], json.loads(r["body"]) if r.get("body") else None


def seed_need(table, need_id="N1", total=30, remaining=None, pending=0, delivered=0,
              hours=3, night=None, item="blanket", claims=None):
    from datetime import timedelta

    from common import timeutil as tu
    now = tu.now()
    deadline = tu.iso((now + timedelta(hours=hours)).replace(microsecond=0))
    night = night or tu.night_id(now)
    it = {
        "pk": f"NEED#{need_id}", "sk": "META", "needId": need_id, "shelterId": "s1",
        "shelterName": "Shelter B (simulated)", "shelterArea": "Nizamuddin",
        "nightId": night, "item": item, "itemLabel": item.capitalize() + "s",
        "forWhom": None, "total": total,
        "remaining": total - pending - delivered if remaining is None else remaining,
        "pending": pending, "delivered": delivered, "deadline": deadline,
        "originalText": "x", "language": "en", "createdAt": tu.iso(now.replace(microsecond=0)),
        "claims": claims or {},
        "gsi1pk": f"NIGHT#{night}", "gsi1sk": f"{deadline}#{need_id}",
    }
    table.put_item(Item=it)
    return it


def get_need(table, need_id="N1"):
    return table.get_item(Key={"pk": f"NEED#{need_id}", "sk": "META"})["Item"]


def check_invariant(table, need_id="N1"):
    n = get_need(table, need_id)
    assert n["remaining"] + n["pending"] + n["delivered"] == n["total"], n
    return n
