from common import timeutil
from common.db import table

DELIVERED = (
    (
        "SET pending = pending - :q, delivered = delivered + :q, "
        "claims.#c.#s = :delivered, claims.#c.deliveredAt = :now"
    ),
    "claims.#c.#s = :claimed",
)
LAPSE = (
    (
        "SET pending = pending - :q, remaining = remaining + :q, "
        "claims.#c.#s = :lapsed, claims.#c.lapsedAt = :now"
    ),
    "claims.#c.#s = :claimed",
)
SFN_IGNORED = {"TaskTimedOut", "InvalidToken", "TaskDoesNotExist"}


def need_key(need_id):
    return {"pk": f"NEED#{need_id}", "sk": "META"}


def transition(expr, need_id, claim_id, qty, new_status, now):
    """Delivered or Lapse update; raises ConditionalCheckFailedException if not CLAIMED."""
    return table().update_item(
        Key=need_key(need_id),
        UpdateExpression=expr[0],
        ConditionExpression=expr[1],
        ExpressionAttributeNames={"#c": claim_id, "#s": "status"},
        ExpressionAttributeValues={
            ":q": qty,
            ":claimed": "CLAIMED",
            ":now": timeutil.iso(now),
            new_status[0]: new_status[1],
        },
        ReturnValues="ALL_NEW",
    )["Attributes"]
