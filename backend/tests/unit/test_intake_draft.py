"""IntakeResult schema and to_draft rules (docs/SPEC.md, Intake agent)."""
from datetime import datetime

import pytest
from pydantic import ValidationError

from common.models import DraftNeed, IntakeResult
from common.timeutil import IST
from intake.handler import to_draft

NOW = datetime(2026, 12, 19, 20, 0, tzinfo=IST)


def need(**kw):
    base = {"item": "blanket", "item_label": "Blankets", "quantity": 30,
            "deadline_local": "23:00", "confidence": "high"}
    return DraftNeed(**{**base, **kw})


def result(needs, questions=(), language="english"):
    return IntakeResult(language=language, needs=list(needs), questions=list(questions))


def test_earlier_than_now_means_tomorrow():
    needs, _ = to_draft(result([need(deadline_local="06:00")]), NOW)
    assert needs[0]["deadline"] == "2026-12-20T06:00:00+05:30"


def test_later_than_now_means_today():
    needs, _ = to_draft(result([need(deadline_local="23:00")]), NOW)
    assert needs[0]["deadline"] == "2026-12-19T23:00:00+05:30"


def test_missing_deadline_defaults_2300_with_question():
    needs, qs = to_draft(result([need(deadline_local=None)]), NOW)
    assert needs[0]["deadline"] == "2026-12-19T23:00:00+05:30"
    assert qs


def test_missing_quantity_is_none_with_question():
    needs, qs = to_draft(result([need(quantity=None)]), NOW)
    assert needs[0]["quantity"] is None
    assert qs


def test_complete_need_has_no_questions():
    _, qs = to_draft(result([need()]), NOW)
    assert qs == []


def test_field_mapping():
    needs, _ = to_draft(result([need(item="jacket_child", item_label="Children's jackets",
                                     quantity=10, for_whom="children", confidence="medium")]), NOW)
    assert needs[0] == {"item": "jacket_child", "itemLabel": "Children's jackets",
                        "quantity": 10, "forWhom": "children",
                        "deadline": "2026-12-19T23:00:00+05:30", "confidence": "medium"}


def test_at_most_10_needs_and_3_questions():
    many = [need(quantity=None, deadline_local=None) for _ in range(10)]
    needs, qs = to_draft(result(many, ["a", "b", "c"]), NOW)
    assert len(needs) <= 10
    assert len(qs) <= 3


@pytest.mark.parametrize("kw", [{"quantity": 0}, {"quantity": 501}, {"deadline_local": "11pm"},
                                {"deadline_local": "9:00"}, {"item": "tent"}])
def test_draftneed_rejects(kw):
    with pytest.raises(ValidationError):
        need(**kw)


def test_draftneed_accepts_bounds():
    assert need(quantity=1).quantity == 1
    assert need(quantity=500).quantity == 500


def test_result_rejects_11_needs_and_4_questions():
    with pytest.raises(ValidationError):
        result([need() for _ in range(11)])
    with pytest.raises(ValidationError):
        result([], ["1", "2", "3", "4"])
