"""Operator scripts (seed, reset, race, smoke, deploy) against moto; spec 'Seed data and tests'."""
import subprocess
import sys
from datetime import datetime
from pathlib import Path

import boto3
import pytest
from conftest import call

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "scripts"))

import reset as reset_mod
import seed as seed_mod

EMAIL = "caretaker@example.org"
AREAS = {"Shelter A (simulated)": "Kashmere Gate", "Shelter B (simulated)": "Nizamuddin",
         "Shelter C (simulated)": "Sarai Kale Khan", "Shelter D (simulated)": "Yamuna Pushta"}
# (shelter, item, total, forWhom, deadline HH:MM)
EXPECTED = {("Shelter B (simulated)", "blanket", 40, None, "22:00"),
            ("Shelter C (simulated)", "quilt", 15, "children", "23:30"),
            ("Shelter C (simulated)", "cap", 10, "children", "23:30"),
            ("Shelter D (simulated)", "socks", 20, "elderly", "23:00")}


def _items(table, prefix):
    out, kw = [], {}
    while True:
        p = table.scan(**kw)
        out += [i for i in p["Items"] if i["pk"].startswith(prefix)]
        if "LastEvaluatedKey" not in p:
            return out
        kw["ExclusiveStartKey"] = p["LastEvaluatedKey"]


@pytest.fixture
def seeded(table, monkeypatch, capsys):
    monkeypatch.delenv("KR_ALERT_EMAIL", raising=False)
    seed_mod.seed(table)
    capsys.readouterr()
    return table


def test_seed_shelters(seeded):
    sh = {s["name"]: s for s in _items(seeded, "SHELTER#") if s["shelterId"] != "s1"}
    assert {n: s["area"] for n, s in sh.items()} == AREAS
    assert all(s["simulated"] is True for s in sh.values())
    assert all("caretakerEmail" not in s for s in sh.values())


def test_seed_needs_exact(seeded):
    needs = _items(seeded, "NEED#")
    got = {(n["shelterName"], n["item"], int(n["total"]), n["forWhom"],
            datetime.fromisoformat(n["deadline"]).strftime("%H:%M")) for n in needs}
    assert got == EXPECTED and len(needs) == 4
    assert not [n for n in needs if n["shelterName"].startswith("Shelter A")]


def test_seed_need_fields(seeded):
    from common import timeutil as tu
    for n in _items(seeded, "NEED#"):
        assert n["total"] == n["remaining"] and n["pending"] == 0 and n["delivered"] == 0
        assert n["remaining"] + n["pending"] + n["delivered"] == n["total"]
        assert n["nightId"] == tu.night_id(tu.now())
        assert n["gsi1pk"] == f"NIGHT#{n['nightId']}"
        assert n["gsi1sk"] == f"{n['deadline']}#{n['needId']}"
        assert n["deadline"].endswith("+05:30")
        assert n["claims"] == {}


def test_seed_email_only_when_set(table, monkeypatch, capsys):
    monkeypatch.setenv("KR_ALERT_EMAIL", EMAIL)
    seed_mod.seed(table)
    out = capsys.readouterr()
    assert EMAIL not in out.out + out.err
    new = [s for s in _items(table, "SHELTER#") if s["shelterId"] != "s1"]
    assert len(new) == 4 and all(s["caretakerEmail"] == EMAIL for s in new)


def test_seeded_needs_visible_via_api(seeded, api):
    s, body = call(api, "GET /needs")
    assert s == 200 and len(body) == 4
    assert [n["deadline"] for n in body] == sorted(n["deadline"] for n in body)
    assert all(n["status"] == "OPEN" for n in body)


def _other_table(name):
    ddb = boto3.resource("dynamodb", region_name="ap-southeast-2")
    t = ddb.create_table(
        TableName=name,
        AttributeDefinitions=[{"AttributeName": n, "AttributeType": "S"} for n in ("pk", "sk")],
        KeySchema=[{"AttributeName": "pk", "KeyType": "HASH"}, {"AttributeName": "sk", "KeyType": "RANGE"}],
        BillingMode="PAY_PER_REQUEST")
    t.put_item(Item={"pk": "KEEP", "sk": "ME"})
    return t


def test_reset_refuses_other_table(table):
    other = _other_table("not-kambal")
    try:
        with pytest.raises(SystemExit) as e:
            reset_mod.reset(other)
        assert e.value.code not in (0, None)
        assert other.scan()["Count"] == 1
    finally:
        other.delete()


def test_reset_refuses_via_env(table, monkeypatch):
    other = _other_table("not-kambal2")
    monkeypatch.setenv("TABLE_NAME", "not-kambal2")
    monkeypatch.setenv("AWS_REGION", "ap-southeast-2")
    try:
        with pytest.raises(SystemExit):
            reset_mod.reset(seed_mod.get_table())
        assert other.scan()["Count"] == 1
    finally:
        other.delete()


def test_reset_wipes_and_reseeds(table, monkeypatch):
    monkeypatch.delenv("KR_ALERT_EMAIL", raising=False)
    table.put_item(Item={"pk": "JUNK#1", "sk": "X", "gsi1pk": "z", "gsi1sk": "z"})
    seed_mod.seed(table)  # stale seed that must be replaced, not doubled
    reset_mod.reset(table)
    keys = {(i["pk"], i["sk"]) for i in table.scan()["Items"]}
    assert ("JUNK#1", "X") not in keys and ("SHELTER#s1", "META") not in keys
    assert len(_items(table, "SHELTER#")) == 4 and len(_items(table, "NEED#")) == 4
    assert table.table_status == "ACTIVE" or table.scan()["Count"] == 8
    boto3.client("dynamodb", region_name="ap-southeast-2").describe_table(TableName="kambal-run")


@pytest.mark.parametrize("cmd", [["bash", "-n", "scripts/smoke.sh"], ["bash", "-n", "scripts/deploy_frontend.sh"],
                                 [sys.executable, "-m", "py_compile", "scripts/race.py"]])
def test_syntax(cmd):
    r = subprocess.run(cmd, cwd=ROOT, check=False, capture_output=True, text=True)
    assert r.returncode == 0, r.stderr
