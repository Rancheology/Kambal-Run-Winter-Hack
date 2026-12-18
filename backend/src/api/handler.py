import base64
import json
import os
from datetime import datetime, timedelta

from boto3.dynamodb.conditions import Key
from botocore.exceptions import BotoCoreError, ClientError
from pydantic import ValidationError
from ulid import ULID

from common import auth, timeutil
from common.db import sfn, table
from common.models import ApproveRequest, ClaimRequest, DeliveredRequest
from common.responses import error, ok, public_claim, public_need

CLAIM = (
    "SET remaining = remaining - :q, pending = pending + :q, claims.#c = :claim",
    "attribute_exists(pk) AND remaining >= :q",
)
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


class BadRequest(Exception):
    pass


def _body(event, model):
    raw = event.get("body") or ""
    if event.get("isBase64Encoded"):
        raw = base64.b64decode(raw).decode()
    try:
        return model.model_validate(json.loads(raw))
    except (ValueError, ValidationError) as e:
        raise BadRequest from e


def _need_key(need_id):
    return {"pk": f"NEED#{need_id}", "sk": "META"}


def _transition(expr, need_id, claim_id, qty, new_status, now):
    """Delivered or Lapse update; raises ConditionalCheckFailedException if not CLAIMED."""
    return table().update_item(
        Key=_need_key(need_id),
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


def _night_needs(night):
    return table().query(
        IndexName="gsi1", KeyConditionExpression=Key("gsi1pk").eq(f"NIGHT#{night}")
    )["Items"]


def get_shelters(event, now):
    items = table().scan(
        FilterExpression="begins_with(pk, :p)", ExpressionAttributeValues={":p": "SHELTER#"}
    )["Items"]
    out = [{"shelterId": i["shelterId"], "name": i["name"], "area": i["area"]} for i in items]
    return ok(200, sorted(out, key=lambda s: s["name"]))


def post_needs(event, now):
    if not auth.is_coordinator(event["headers"]):
        return error(401, "UNAUTHORIZED", "Unauthorized")
    req = _body(event, ApproveRequest)
    draft = table().get_item(Key={"pk": f"DRAFT#{req.draftId}", "sk": "META"}).get("Item")
    if not draft:
        return error(404, "NOT_FOUND", "Draft not found")
    shelter = (
        table().get_item(Key={"pk": f"SHELTER#{draft['shelterId']}", "sk": "META"}).get("Item")
    )
    if not shelter:
        return error(404, "NOT_FOUND", "Shelter not found")
    night = timeutil.night_id(now)
    language = (draft.get("result") or {}).get("language", "other")
    needs = []
    for n in req.needs:
        need_id = str(ULID())
        deadline = timeutil.iso(n.deadline)
        item = {
            **_need_key(need_id),
            "needId": need_id,
            "shelterId": shelter["shelterId"],
            "shelterName": shelter["name"],
            "shelterArea": shelter["area"],
            "nightId": night,
            "item": n.item,
            "itemLabel": n.itemLabel,
            "forWhom": n.forWhom,
            "total": n.quantity,
            "remaining": n.quantity,
            "pending": 0,
            "delivered": 0,
            "deadline": deadline,
            "originalText": draft["originalText"],
            "language": language,
            "createdAt": timeutil.iso(now),
            "claims": {},
            "gsi1pk": f"NIGHT#{night}",
            "gsi1sk": f"{deadline}#{need_id}",
        }
        table().put_item(Item=item)
        needs.append(public_need(item, now))
    return ok(201, {"needs": needs})


def get_needs(event, now):
    night = (event.get("queryStringParameters") or {}).get("night") or timeutil.night_id(now)
    return ok(200, [public_need(i, now) for i in _night_needs(night)])


def get_uncovered(event, now):
    shelters = {}
    for i in _night_needs(timeutil.night_id(now)):  # already sorted by deadline
        if i["remaining"] > 0:
            deadline = datetime.fromisoformat(i["deadline"])
            shelter = shelters.setdefault(
                i["shelterId"],
                {
                    "shelter": {
                        "shelterId": i["shelterId"],
                        "name": i["shelterName"],
                        "area": i["shelterArea"],
                    },
                    "needs": [],
                },
            )
            shelter["needs"].append(
                {
                    "needId": i["needId"],
                    "item": i["item"],
                    "itemLabel": i["itemLabel"],
                    "remaining": int(i["remaining"]),
                    "deadline": i["deadline"],
                    "minutesLeft": timeutil.minutes_left(deadline, now),
                }
            )
    return ok(200, list(shelters.values()))  # dicts keep insertion order = earliest deadline first


def post_claim(event, now):
    need_id = event["pathParameters"]["needId"]
    req = _body(event, ClaimRequest)
    claim_id = str(ULID())
    if os.environ.get("DEMO_MODE") == "true":
        seconds = int(os.environ.get("DEMO_TIMEOUT_SECONDS", "120"))
    else:
        need = table().get_item(Key=_need_key(need_id)).get("Item")
        if not need:
            return error(404, "NOT_FOUND", "Need not found")
        seconds = timeutil.window_seconds(datetime.fromisoformat(need["deadline"]), now)
    claim = {
        "claimId": claim_id,
        "volunteerId": req.volunteerId,
        "volunteerName": req.volunteerName,
        "qty": req.qty,
        "status": "CLAIMED",
        "claimedAt": timeutil.iso(now),
        "expiresAt": timeutil.iso(now + timedelta(seconds=seconds)),
    }
    try:
        table().update_item(
            Key=_need_key(need_id),
            UpdateExpression=CLAIM[0],
            ConditionExpression=CLAIM[1],
            ExpressionAttributeNames={"#c": claim_id},
            ExpressionAttributeValues={":q": req.qty, ":claim": claim},
            ReturnValues="ALL_NEW",
            ReturnValuesOnConditionCheckFailure="ALL_OLD",
        )
    except ClientError as e:
        if e.response["Error"]["Code"] != "ConditionalCheckFailedException":
            raise
        old = e.response.get("Item")  # low-level format: {"remaining": {"N": "5"}}
        if not old:
            return error(404, "NOT_FOUND", "Need not found")
        left = int(old["remaining"]["N"])
        return error(409, "NOT_ENOUGH_LEFT", f"Only {left} left now", remaining=left)
    try:
        started = sfn().start_execution(
            stateMachineArn=os.environ["STATE_MACHINE_ARN"],
            name=claim_id,
            input=json.dumps({"needId": need_id, "claimId": claim_id, "timeoutSeconds": seconds}),
        )
    except (ClientError, BotoCoreError):
        _transition(LAPSE, need_id, claim_id, req.qty, (":lapsed", "LAPSED"), now)
        return error(503, "SERVICE_UNAVAILABLE", "Could not start the timer, try again")
    updated = table().update_item(
        Key=_need_key(need_id),
        UpdateExpression="SET claims.#c.executionArn = :a",
        ExpressionAttributeNames={"#c": claim_id},
        ExpressionAttributeValues={":a": started["executionArn"]},
        ReturnValues="ALL_NEW",
    )["Attributes"]
    return ok(
        201, {"claim": public_claim(updated["claims"][claim_id]), "need": public_need(updated, now)}
    )


def post_delivered(event, now):
    need_id = event["pathParameters"]["needId"]
    claim_id = event["pathParameters"]["claimId"]
    req = _body(event, DeliveredRequest)
    need = table().get_item(Key=_need_key(need_id)).get("Item")
    claim = (need or {}).get("claims", {}).get(claim_id)
    if not claim:
        return error(404, "NOT_FOUND", "Claim not found")
    if claim["volunteerId"] != req.volunteerId:
        return error(403, "FORBIDDEN", "This run belongs to another volunteer")
    try:
        updated = _transition(
            DELIVERED, need_id, claim_id, claim["qty"], (":delivered", "DELIVERED"), now
        )
    except ClientError as e:
        if e.response["Error"]["Code"] != "ConditionalCheckFailedException":
            raise
        status = table().get_item(Key=_need_key(need_id))["Item"]["claims"][claim_id]["status"]
        message = (
            "Already delivered" if status == "DELIVERED" else "This run lapsed and was reopened"
        )
        return error(409, "CLAIM_NOT_OPEN", message, status=status)
    token = updated["claims"][claim_id].get("taskToken")
    if token:
        try:
            sfn().send_task_success(taskToken=token, output="{}")
        except ClientError as e:
            if e.response["Error"]["Code"] not in SFN_IGNORED:
                raise
    return ok(
        200, {"claim": public_claim(updated["claims"][claim_id]), "need": public_need(updated, now)}
    )


def get_claims(event, now):
    volunteer = (event.get("queryStringParameters") or {}).get("volunteer")
    if not volunteer:
        return error(400, "BAD_REQUEST", "volunteer is required")
    out = [
        {"claim": public_claim(c), "need": public_need(i, now)}
        for i in _night_needs(timeutil.night_id(now))
        for c in i.get("claims", {}).values()
        if c["volunteerId"] == volunteer
    ]
    out.sort(key=lambda x: x["claim"]["claimedAt"], reverse=True)
    return ok(200, out)


ROUTES = {
    "GET /shelters": get_shelters,
    "POST /needs": post_needs,
    "GET /needs": get_needs,
    "GET /uncovered": get_uncovered,
    "POST /needs/{needId}/claims": post_claim,
    "POST /needs/{needId}/claims/{claimId}/delivered": post_delivered,
    "GET /claims": get_claims,
}


def handler(event, context):
    route = ROUTES.get(event.get("routeKey"))
    if not route:
        return error(404, "NOT_FOUND", "Not found")
    try:
        return route(event, timeutil.now())
    except BadRequest:
        return error(400, "BAD_REQUEST", "Invalid request")
