from datetime import datetime, timedelta, timezone

import pytest
from pydantic import ValidationError

from common.models import (
    ApproveNeed,
    ApproveRequest,
    ClaimRequest,
    DeliveredRequest,
    IntakeRequest,
    derive_status,
)

DL = datetime(2026, 12, 19, 22, 0, tzinfo=timezone(timedelta(hours=5, minutes=30)))


def need(**kw):
    base = {"item": "blanket", "itemLabel": "Blankets", "quantity": 10, "forWhom": None, "deadline": DL}
    base.update(kw)
    return base


@pytest.mark.parametrize("r,p,s", [(5, 0, "OPEN"), (5, 3, "OPEN"), (0, 3, "COVERED"), (0, 0, "DONE")])
def test_derive_status(r, p, s):
    assert derive_status(r, p) == s


def test_claim_valid_and_limits():
    assert ClaimRequest(volunteerId="v", volunteerName="Aman", qty=1)
    assert ClaimRequest(volunteerId="v" * 64, volunteerName="A" * 40, qty=500)


@pytest.mark.parametrize("kw", [
    {"qty": 0}, {"qty": 501}, {"volunteerName": ""}, {"volunteerName": "A" * 41},
    {"volunteerId": ""}, {"volunteerId": "v" * 65}, {"extra": 1},
])
def test_claim_rejects(kw):
    body = {"volunteerId": "v", "volunteerName": "Aman", "qty": 5}
    body.update(kw)
    with pytest.raises(ValidationError):
        ClaimRequest(**body)


def test_delivered():
    assert DeliveredRequest(volunteerId="v")
    with pytest.raises(ValidationError):
        DeliveredRequest(volunteerId="v", extra=1)


def test_approve_need_valid():
    assert ApproveNeed(**need(forWhom="children"))
    for item in ("blanket", "quilt", "sweater", "jacket_child", "jacket_adult",
                 "socks", "cap", "thermal", "mattress", "other"):
        ApproveNeed(**need(item=item))


@pytest.mark.parametrize("kw", [
    {"item": "car"}, {"itemLabel": ""}, {"itemLabel": "x" * 61}, {"quantity": 0},
    {"quantity": 501}, {"forWhom": "x" * 61}, {"extra": 1},
    {"deadline": datetime(2026, 12, 19, 22, 0)},  # naive
])
def test_approve_need_rejects(kw):
    with pytest.raises(ValidationError):
        ApproveNeed(**need(**kw))


def test_approve_need_forwhom_optional_max():
    assert ApproveNeed(**need(forWhom="x" * 60))
    body = need()
    body.pop("forWhom")
    assert ApproveNeed(**body)


def test_approve_request_counts():
    assert ApproveRequest(draftId="d", needs=[need()] * 10)
    with pytest.raises(ValidationError):
        ApproveRequest(draftId="d", needs=[])
    with pytest.raises(ValidationError):
        ApproveRequest(draftId="d", needs=[need()] * 11)
    with pytest.raises(ValidationError):
        ApproveRequest(draftId="d", needs=[need()], extra=1)


def test_intake_text_limits():
    assert IntakeRequest(shelterId="s", text="a")
    assert IntakeRequest(shelterId="s", text="a" * 2000)
    with pytest.raises(ValidationError):
        IntakeRequest(shelterId="s", text="a" * 2001)
    with pytest.raises(ValidationError):
        IntakeRequest(shelterId="s", text="")
    with pytest.raises(ValidationError):
        IntakeRequest(shelterId="s", text="x", extra=1)
