import json
from datetime import datetime
from decimal import Decimal

from common.models import derive_status

_HIDDEN = {"pk", "sk", "gsi1pk", "gsi1sk"}


def _plain(v):
    if isinstance(v, Decimal):
        return int(v)
    if isinstance(v, dict):
        return {k: _plain(x) for k, x in v.items()}
    if isinstance(v, list):
        return [_plain(x) for x in v]
    return v


def ok(status: int, body) -> dict:
    return {
        "statusCode": status,
        "headers": {"content-type": "application/json"},
        "body": json.dumps(_plain(body)),
    }


def error(status: int, code: str, message: str, /, **extra) -> dict:
    return ok(status, {"error": {"code": code, "message": message, **extra}})


def public_claim(claim: dict) -> dict:
    return _plain({k: v for k, v in claim.items() if k != "taskToken"})


def public_need(item: dict, now: datetime) -> dict:
    need = _plain({k: v for k, v in item.items() if k not in _HIDDEN})
    need["claims"] = {cid: public_claim(c) for cid, c in item.get("claims", {}).items()}
    need["status"] = derive_status(need["remaining"], need["pending"])
    need["pastDeadline"] = now > datetime.fromisoformat(need["deadline"])
    return need
