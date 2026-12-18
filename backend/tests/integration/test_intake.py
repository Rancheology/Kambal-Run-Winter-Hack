"""POST /intake handler (docs/SPEC.md Intake agent; docs/API.md POST /intake, Draft)."""
import json
import os
import time
from typing import ClassVar

import pytest
from conftest import KEY, call
from strands.types.exceptions import StructuredOutputException

from common.models import DraftNeed, IntakeResult

AUTH = {"x-coordinator-key": KEY}
HINGLISH = "30 kambal aur 10 bachon ke jacket chahiye, 11 baje tak"
os.environ.setdefault("MODEL_ID", "amazon.nova-lite-v1:0")


def hinglish_result():
    return IntakeResult(language="hinglish", needs=[
        DraftNeed(item="blanket", item_label="Blankets", quantity=30,
                  deadline_local="23:00", confidence="high"),
        DraftNeed(item="jacket_child", item_label="Children's jackets", quantity=10,
                  for_whom="children", deadline_local="23:00", confidence="high"),
    ])


class FakeAgent:
    """Each construction is recorded; each call pops the next outcome."""
    constructed = 0
    outcomes: ClassVar[list] = []

    def __init__(self, *a, **kw):
        type(self).constructed += 1

    def __call__(self, *a, **kw):
        o = type(self).outcomes.pop(0)
        if isinstance(o, Exception):
            raise o
        return type("R", (), {"structured_output": o})()


@pytest.fixture
def intake(table, monkeypatch):
    import intake.handler as h
    FakeAgent.constructed, FakeAgent.outcomes = 0, []
    monkeypatch.setattr(h, "Agent", FakeAgent)
    monkeypatch.setattr(h, "time", type("T", (), {
        "sleep": staticmethod(lambda s: None), "monotonic": staticmethod(time.monotonic)}))
    return h.handler


def post(intake, body=None, headers=AUTH, **kw):
    return call(intake, "POST /intake", body, headers=headers, **kw)


def drafts(table):
    return [i for i in table.scan()["Items"] if i["pk"].startswith("DRAFT#")]


def test_auth_required(intake):
    body = {"shelterId": "s1", "text": HINGLISH}
    assert post(intake, body, headers={})[0] == 401
    assert post(intake, body, headers={"x-coordinator-key": "wrong"})[0] == 401


@pytest.mark.parametrize("body", [
    {"shelterId": "s1", "text": ""},
    {"shelterId": "s1", "text": "x" * 2001},
    {"shelterId": "s1", "text": "hi", "extra": 1},
])
def test_bad_request(intake, body):
    assert post(intake, body)[0] == 400
    assert FakeAgent.constructed == 0


def test_unknown_shelter_404(intake):
    assert post(intake, {"shelterId": "nope", "text": "hi"})[0] == 404


def test_hinglish_ok_and_draft_stored(intake, table):
    FakeAgent.outcomes = [hinglish_result()]
    before = int(time.time())
    s, b = post(intake, {"shelterId": "s1", "text": HINGLISH})
    assert s == 200
    assert b["language"] == "hinglish" and b["draftId"]
    assert [(n["item"], n["quantity"]) for n in b["needs"]] == [("blanket", 30), ("jacket_child", 10)]
    assert b["needs"][1]["forWhom"] == "children"
    assert all(n["deadline"].endswith("+05:30") for n in b["needs"])
    d = table.get_item(Key={"pk": f"DRAFT#{b['draftId']}", "sk": "META"})["Item"]
    assert d["originalText"] == HINGLISH and d["shelterId"] == "s1"
    assert d["result"]["language"] == "hinglish"
    assert abs(int(d["ttl"]) - (before + 86400)) < 60


def test_two_failures_422_cannot_read(intake, table):
    FakeAgent.outcomes = [StructuredOutputException("bad"), StructuredOutputException("bad")]
    s, b = post(intake, {"shelterId": "s1", "text": HINGLISH})
    assert s == 422
    assert b["error"]["code"] == "CANNOT_READ" and b["error"]["draftId"]
    d = table.get_item(Key={"pk": f"DRAFT#{b['error']['draftId']}", "sk": "META"})["Item"]
    assert d["result"] is None


def test_one_failure_then_success_retries(intake):
    FakeAgent.outcomes = [StructuredOutputException("bad"), hinglish_result()]
    assert post(intake, {"shelterId": "s1", "text": HINGLISH})[0] == 200


def test_fresh_agent_per_request(intake):
    FakeAgent.outcomes = [hinglish_result(), hinglish_result()]
    post(intake, {"shelterId": "s1", "text": HINGLISH})
    post(intake, {"shelterId": "s1", "text": HINGLISH})
    assert FakeAgent.constructed == 2


def test_writes_only_a_draft_no_needs(intake, table):
    FakeAgent.outcomes = [hinglish_result()]
    post(intake, {"shelterId": "s1", "text": HINGLISH})
    pks = [i["pk"].split("#")[0] for i in table.scan()["Items"]]
    assert "NEED" not in pks
    assert pks.count("DRAFT") == 1


def test_message_text_not_logged(intake, capsys, caplog):
    secret = "UNIQUEMARKER kambal 77 chahiye"
    FakeAgent.outcomes = [hinglish_result()]
    post(intake, {"shelterId": "s1", "text": secret})
    out = capsys.readouterr()
    assert "UNIQUEMARKER" not in out.out + out.err + caplog.text
    assert json.dumps(secret) not in out.out
