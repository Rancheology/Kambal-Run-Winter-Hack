"""POST /summary (docs/API.md Routes; SPEC Night summary)."""
import os
import re
from typing import ClassVar

import pytest
from conftest import KEY, call, seed_need

os.environ.setdefault("MODEL_ID", "amazon.nova-lite-v1:0")

from common import timeutil as tu
from summary import handler as sh

AUTH = {"x-coordinator-key": KEY}
ROUTE = "POST /summary"


class FakeAgent:
    outcomes: ClassVar[list] = []
    calls = 0

    def __init__(self, *a, **kw):
        pass

    def __call__(self, *a, **kw):
        type(self).calls += 1
        text = type(self).outcomes.pop(0)
        return type("R", (), {"structured_output": type("S", (), {"text": text})()})()


@pytest.fixture
def agent(monkeypatch):
    FakeAgent.outcomes, FakeAgent.calls = [], 0
    monkeypatch.setattr(sh, "Agent", FakeAgent)
    monkeypatch.setattr(sh, "_model", lambda: None)
    return FakeAgent


@pytest.fixture
def night(table):
    seed_need(table, "A", total=10, remaining=0, delivered=10, item="blanket",
              claims={"c1": {"status": "DELIVERED", "qty": 10}})
    seed_need(table, "B", total=20, remaining=5, delivered=5, item="jacket", hours=-1,
              claims={"c2": {"status": "LAPSED", "qty": 5}})
    return tu.night_id(tu.now())


def test_401_missing_and_wrong_key(table):
    assert call(sh.handler, ROUTE, body={})[0] == 401
    assert call(sh.handler, ROUTE, body={}, headers={"x-coordinator-key": "nope"})[0] == 401


@pytest.mark.parametrize("bad", ["tonight", "2026-13-40", 5])
def test_400_bad_night(table, agent, bad):
    assert call(sh.handler, ROUTE, body={"night": bad}, headers=AUTH)[0] == 400


def test_200_text_facts_and_stored(table, agent, night):
    agent.outcomes = ["1 shelter was served with 10 blankets delivered."]
    code, body = call(sh.handler, ROUTE, body={"night": night}, headers=AUTH)
    assert code == 200
    assert body["text"] == "1 shelter was served with 10 blankets delivered."
    assert body["facts"]["itemsDelivered"] == {"Blankets": 10, "Jackets": 5}
    assert body["facts"]["claimsLapsed"] == 1 and body["facts"]["requestsMissed"] == 1
    item = table.get_item(Key={"pk": f"NIGHT#{night}", "sk": "SUMMARY"})["Item"]
    assert item["text"] == body["text"] and item["createdAt"]
    assert item["facts"]["requestsCovered"] == 1


def test_invented_number_twice_falls_back(table, agent, night):
    agent.outcomes = ["99 blankets were delivered.", "Also 77 jackets."]
    code, body = call(sh.handler, ROUTE, body={"night": night}, headers=AUTH)
    assert code == 200 and agent.calls == 2
    assert sh.numbers_ok(body["text"], body["facts"])
    assert "99" not in body["text"] and "77" not in body["text"]


def test_second_try_can_succeed(table, agent, night):
    agent.outcomes = ["99 blankets.", "10 blankets went out."]
    _, body = call(sh.handler, ROUTE, body={"night": night}, headers=AUTH)
    assert body["text"] == "10 blankets went out."


@pytest.mark.parametrize("outcomes", [
    ["10 blankets went out."], ["400 blankets."] * 2, ["1,000 blankets."] * 2])
def test_every_number_in_text_is_in_facts(table, agent, night, outcomes):
    agent.outcomes = list(outcomes)
    _, body = call(sh.handler, ROUTE, body={"night": night}, headers=AUTH)
    allowed = {str(v) for v in body["facts"].values() if isinstance(v, int)}
    allowed |= {str(v) for v in body["facts"]["itemsDelivered"].values()}
    assert all(n in allowed for n in re.findall(r"\d+", body["text"]))


def test_at_most_three_sentences(table, agent, night):
    agent.outcomes = ["a.", "b."]  # fallback path must also be short
    _, body = call(sh.handler, ROUTE, body={"night": night}, headers=AUTH)
    assert len([s for s in re.split(r"(?<=[.!?])\s+", body["text"].strip()) if s]) <= 3


def test_empty_night_still_works(table, agent):
    agent.outcomes = ["A quiet night."]
    code, body = call(sh.handler, ROUTE, body={"night": "2020-01-01"}, headers=AUTH)
    assert code == 200 and body["facts"]["sheltersServed"] == 0


def test_text_ok_rejects_number_words_and_long_text():
    facts = {"sheltersServed": 1, "itemsDelivered": {"Blankets": 10}, "requestsCovered": 1,
             "claimsLapsed": 0, "requestsMissed": 0}
    assert not sh.text_ok("Ten blankets.", facts)
    assert not sh.text_ok("A. B. C. D.", facts)
    assert sh.text_ok("10 blankets went out.", facts)


def test_four_sentences_twice_falls_back(table, agent, night):
    agent.outcomes = ["A. B. C. D."] * 2
    code, body = call(sh.handler, ROUTE, body={"night": night}, headers=AUTH)
    assert code == 200 and agent.calls == 2
    assert body["text"] == sh.fallback(body["facts"])
    assert len(re.findall(r"[.!?](?:\s|$)", body["text"])) <= 3


def test_number_word_twice_falls_back(table, agent, night):
    agent.outcomes = ["Ten blankets went out."] * 2
    _, body = call(sh.handler, ROUTE, body={"night": night}, headers=AUTH)
    assert body["text"] == sh.fallback(body["facts"])


@pytest.mark.parametrize("exc", [RuntimeError("boom"), KeyError("k")])
def test_agent_error_falls_back_not_500(table, monkeypatch, night, exc):
    class Boom:
        def __init__(self, *a, **kw):
            pass

        def __call__(self, *a, **kw):
            raise exc

    monkeypatch.setattr(sh, "Agent", Boom)
    monkeypatch.setattr(sh, "_model", lambda: None)
    code, body = call(sh.handler, ROUTE, body={"night": night}, headers=AUTH)
    assert code == 200 and body["text"] == sh.fallback(body["facts"])
