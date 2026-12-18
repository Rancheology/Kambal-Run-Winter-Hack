from datetime import timedelta
from decimal import Decimal

from common import timeutil as tu
from common.responses import public_need


def test_public_need_strips_secrets_and_adds_status():
    now = tu.now()
    item = {
        "pk": "NEED#N", "sk": "META", "gsi1pk": "g", "gsi1sk": "h", "needId": "N",
        "total": Decimal(30), "remaining": Decimal(0), "pending": Decimal(30),
        "delivered": Decimal(0),
        "deadline": tu.iso((now + timedelta(hours=1)).replace(microsecond=0)),
        "claims": {"C": {"claimId": "C", "qty": Decimal(30), "status": "CLAIMED",
                         "taskToken": "SECRET", "volunteerId": "v"}},
    }
    out = public_need(item, now)
    for k in ("pk", "sk", "gsi1pk", "gsi1sk"):
        assert k not in out
    assert "taskToken" not in out["claims"]["C"]
    assert out["claims"]["C"]["claimId"] == "C"
    assert out["status"] == "COVERED"
    assert out["pastDeadline"] is False
    assert "SECRET" not in repr(out)
    assert "taskToken" in item["claims"]["C"]  # input not mutated


def test_past_deadline_flag():
    now = tu.now()
    item = {"needId": "N", "total": 5, "remaining": 5, "pending": 0, "delivered": 0,
            "deadline": tu.iso((now - timedelta(hours=1)).replace(microsecond=0)), "claims": {}}
    out = public_need(item, now)
    assert out["pastDeadline"] is True and out["status"] == "OPEN"
