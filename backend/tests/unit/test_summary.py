"""summary.compute_facts / numbers_ok (docs/SPEC.md Night summary)."""
import os

from conftest import seed_need

os.environ.setdefault("MODEL_ID", "amazon.nova-lite-v1:0")

from common import timeutil as tu
from summary.handler import compute_facts, numbers_ok

FACTS = {"sheltersServed": 2, "itemsDelivered": {"Blankets": 30, "Jackets": 12},
         "requestsCovered": 1, "claimsLapsed": 4, "requestsMissed": 3}


def test_numbers_ok_true_for_facts_incl_nested():
    assert numbers_ok("2 shelters got 30 blankets and 12 jackets; 4 lapsed, 3 missed, 1 covered.", FACTS)
    assert numbers_ok("Quiet night.", FACTS)  # no numbers at all


def test_numbers_ok_false_for_invented_number():
    assert not numbers_ok("99 blankets were delivered.", FACTS)
    assert not numbers_ok("30 blankets to 7 shelters.", FACTS)


def test_numbers_ok_comma_grouping_rejected():
    # Reading: digits are compared literally, so "1,000" is "1" and "000" and fails even
    # when a fact is 1000. Strict is the safe side of "AI can't invent numbers".
    facts = {**FACTS, "itemsDelivered": {"Blankets": 1000}}
    assert numbers_ok("1000 blankets", facts)
    assert not numbers_ok("1,000 blankets", facts)


def test_compute_facts_seeded_night(table):
    now = tu.now()
    seed_need(table, "A", total=10, remaining=0, pending=0, delivered=10, item="blanket",
              claims={"c1": {"status": "DELIVERED", "qty": 10}})
    seed_need(table, "B", total=20, remaining=5, pending=0, delivered=5, item="blanket", hours=-1,
              claims={"c2": {"status": "LAPSED", "qty": 5}, "c3": {"status": "LAPSED", "qty": 5},
                      "c4": {"status": "DELIVERED", "qty": 5}})
    seed_need(table, "C", total=8, remaining=8, item="jacket", hours=3)  # open, future
    needs = [table.get_item(Key={"pk": f"NEED#{i}", "sk": "META"})["Item"] for i in "ABC"]
    f = compute_facts(needs, now)
    assert f["requestsCovered"] == 1
    assert f["sheltersServed"] == 1  # both delivering needs are shelter s1
    assert f["itemsDelivered"] == {"Blankets": 15}
    assert f["claimsLapsed"] == 2
    assert f["requestsMissed"] == 1  # B only; C's deadline is in the future


def test_compute_facts_empty():
    f = compute_facts([], tu.now())
    assert f == {"sheltersServed": 0, "itemsDelivered": {}, "requestsCovered": 0,
                 "claimsLapsed": 0, "requestsMissed": 0}
