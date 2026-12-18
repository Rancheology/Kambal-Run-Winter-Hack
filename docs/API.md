# Kambal Run: API and backend contract

The build reference every task follows. It adds detail to docs/SPEC.md ("Data model and API", "Delivery loop and email"). Where they differ on detail, this file wins; on intent, the spec wins.

## Runtime layout

- `backend/src` is the Lambda `CodeUri` for every function. Handlers: `api.handler.handler`, `intake.handler.handler`, `claim_start.handler.handler`, `lapse.handler.handler`, `summary.handler.handler`.
- Shared code lives in `backend/src/common` and is imported as `from common import ...`. Tests run with `backend/src` on `sys.path` (pytest `pythonpath = ["src"]` in `backend/pyproject.toml`).
- Runtime deps in `backend/src/requirements.txt` (pydantic, python-ulid; boto3 comes with Lambda). Dev deps in `backend/requirements-dev.txt`. Venv at `backend/.venv` (Python 3.13).
- Env vars: `TABLE_NAME`, `REGION`, `DEMO_MODE` ("true"/"false"), `DEMO_TIMEOUT_SECONDS` (int, default 120), `STATE_MACHINE_ARN` (Api), `COORDINATOR_KEY` (Api, Intake, Summary), `MODEL_ID` (Intake, Summary), `ALERTS_TOPIC_ARN` (Lapse), `SHELTERS_TOPIC_ARN` (Api, stretch).
- boto3 clients and resources are created lazily (inside functions, cached), never at import time, so moto tests can start their mock first.
- Events are API Gateway HTTP API payload format 2.0: dispatch on `event["routeKey"]` (for example `"POST /needs/{needId}/claims"`); read `event.get("pathParameters") or {}`, `event.get("queryStringParameters") or {}`, `event["headers"]` (lower-case keys), `event.get("body")` (a string; base64 when `event.get("isBase64Encoded")`).
- Responses: `{"statusCode": n, "headers": {"content-type": "application/json"}, "body": "<json>"}`. Errors: `{"error": {"code": "...", "message": "...", ...extra}}`. Invalid JSON or a body that fails Pydantic: 400 `BAD_REQUEST`. Unknown route: 404 `NOT_FOUND`.
- Request bodies reject unknown fields (Pydantic `extra="forbid"`).
- Coordinator routes read header `x-coordinator-key` and compare it with `hmac.compare_digest` against `COORDINATOR_KEY`. Missing or wrong: 401 `{"error": {"code": "UNAUTHORIZED", "message": "Unauthorized"}}`, no detail.
- Never log whole message text or the coordinator key.

## Time rules (`backend/src/common/timeutil.py`)

- `IST` is UTC+05:30. Every stored time is ISO 8601 with the `+05:30` offset, seconds precision (for example `2026-12-19T23:00:00+05:30`).
- `now() -> datetime`: current time, IST-aware.
- `night_id(now: datetime) -> str`: the IST date as `YYYY-MM-DD`, except that before 12:00 noon IST it is the previous date. 11:59 IST on the 20th gives `2026-12-19`; 12:00 IST on the 20th gives `2026-12-20`; 01:00 IST on the 20th gives `2026-12-19`.
- `resolve_deadline(hhmm: str, now: datetime) -> datetime`: today's IST date at HH:MM; if that is earlier than `now`, the next day.
- `window_seconds(deadline: datetime, now: datetime) -> int`: `clamp(deadline - now + 1800 s, 900, 21600)`. When `DEMO_MODE == "true"` the claim handler uses `DEMO_TIMEOUT_SECONDS` instead.
- `minutes_left(deadline: datetime, now: datetime) -> int`: whole minutes, rounded down, may be negative.

## Items in table `kambal-run` (keys `pk`, `sk`, strings)

- Shelter: `pk` `SHELTER#<shelterId>`, `sk` `META`; `shelterId`, `name`, `area`, `city`, `caretakerEmail`, `simulated` = true.
- Need: `pk` `NEED#<needId>`, `sk` `META`; `needId`, `shelterId`, `shelterName`, `shelterArea` (copied from the shelter when approved), `nightId`, `item`, `itemLabel`, `forWhom` (may be null), `total`, `remaining`, `pending`, `delivered`, `deadline`, `originalText`, `language`, `createdAt`, `claims` (map claimId to claim), `gsi1pk` = `NIGHT#<nightId>`, `gsi1sk` = `<deadline>#<needId>`.
- Claim (entry in `claims`): `claimId`, `volunteerId`, `volunteerName`, `qty`, `status` (`CLAIMED`, `DELIVERED`, `LAPSED`), `claimedAt`, `expiresAt`, `executionArn`, `taskToken` (never returned by the API), `deliveredAt`, `lapsedAt`.
- Draft: `pk` `DRAFT#<draftId>`, `sk` `META`; `draftId`, `shelterId`, `originalText`, `result` (the agent's JSON, or null when it could not read), `createdAt`, `ttl` (epoch seconds, now + 24 h).
- Night summary (stretch): `pk` `NIGHT#<nightId>`, `sk` `SUMMARY`; `text`, `facts`, `createdAt`.
- `needId`, `claimId`, `draftId` are ULID strings (python-ulid).
- `nightId` of a need is `night_id(now)` at approval time.
- Status is derived on read, never stored: `OPEN` if remaining > 0; `COVERED` if remaining == 0 and pending > 0; `DONE` if remaining == 0 and pending == 0. `pastDeadline` is true when now > deadline.
- Invariant: `remaining + pending + delivered == total` always.

## Conditional updates

Exactly as docs/SPEC.md "The three conditional updates". Claim: `attribute_exists(pk) AND remaining >= :q`. Delivered and Lapse: `claims.#c.#s = :claimed`.

## Public JSON shapes

- Need: every Need attribute except `pk`, `sk`, `gsi1pk`, `gsi1sk`; numbers as JSON integers; each claim without `taskToken`; plus `status` and `pastDeadline`.
- Claim: the claim map entry without `taskToken` (it includes `claimId`).

## Routes

| Route | Lambda | Auth | Request | Responses |
| --- | --- | --- | --- | --- |
| GET `/shelters` | Api | none | none | 200 `[{shelterId, name, area}]` sorted by name |
| POST `/intake` | Intake | coordinator | `{shelterId, text}` (text 1 to 2000 chars) | 200 `{draftId, language, needs: [{item, itemLabel, quantity (int or null), forWhom (or null), deadline (ISO +05:30), confidence}], questions: [string]}`; 422 `{"error": {"code": "CANNOT_READ", "message": "...", "draftId": "..."}}`; 404 unknown shelter |
| POST `/needs` | Api | coordinator | `{draftId, needs: [{item, itemLabel, quantity (1 to 500), forWhom (or null), deadline (ISO with offset)}]}` (1 to 10 needs) | 201 `{needs: [Need]}`; 404 if the draft is missing |
| GET `/needs?night=YYYY-MM-DD` | Api | none | night defaults to `night_id(now())` | 200 `[Need]` sorted by deadline (query on `gsi1`) |
| GET `/uncovered` | Api | none | tonight | 200 `[{shelter: {shelterId, name, area}, needs: [{needId, item, itemLabel, remaining, deadline, minutesLeft}]}]`: only needs with remaining > 0, needs sorted by deadline, shelters by their earliest deadline; `[]` when everything is covered |
| POST `/needs/{needId}/claims` | Api | none | `{volunteerId (1 to 64 chars), volunteerName (1 to 40 chars), qty (1 to 500)}` | 201 `{claim, need}`; 409 `{"error": {"code": "NOT_ENOUGH_LEFT", "message": "Only N left now", "remaining": N}}`; 404 `NOT_FOUND`; 503 `SERVICE_UNAVAILABLE` when the timer could not start (the claim is undone) |
| POST `/needs/{needId}/claims/{claimId}/delivered` | Api | none | `{volunteerId}` | 200 `{claim, need}`; 403 `FORBIDDEN` if the volunteer differs; 404 if the need or claim is missing; 409 `{"error": {"code": "CLAIM_NOT_OPEN", "message": "This run lapsed and was reopened" or "Already delivered", "status": "LAPSED" or "DELIVERED"}}` |
| GET `/claims?volunteer=<id>` | Api | none | none | 200 `[{claim, need}]` for tonight's needs, newest claim first; 400 if `volunteer` is missing |
| POST `/summary` (stretch) | Summary | coordinator | `{night}` | 200 `{text, facts}` |

## Claim handler

Validate, make `claimId`, run the claim update. Then `StartExecution(stateMachineArn=STATE_MACHINE_ARN, name=claimId, input=json {needId, claimId, timeoutSeconds})`, save `executionArn` on the claim, return 201. `claimedAt` is now; `expiresAt` = claimedAt + timeoutSeconds. If StartExecution fails: run the Lapse update (same condition) to undo, return 503. On a failed claim condition, read the current item via `ReturnValuesOnConditionCheckFailure="ALL_OLD"`: no item means 404, otherwise 409 with its `remaining`.

## Delivered handler

Get the need (404 if the need or the claim is missing; 403 if `volunteerId` differs). Run the Delivered update (condition failure: 409 `CLAIM_NOT_OPEN` with the current status). If the updated claim has a `taskToken`, call `SendTaskSuccess(taskToken, output="{}")`, ignoring `TaskTimedOut`, `InvalidToken` and `TaskDoesNotExist`. Return 200.

## Step Functions Lambdas

- ClaimStart event: `{needId, claimId, taskToken}`. Save `taskToken` on the claim (`SET claims.#c.taskToken`, condition `attribute_exists(claims.#c)`, `ReturnValues="ALL_NEW"`). If the claim's status is `DELIVERED`, call `SendTaskSuccess`. If it is `LAPSED` or the claim or need is missing, call `SendTaskFailure(error="ClaimNotOpen")`. Otherwise return and let the execution wait.
- Lapse event: the execution input plus `timeout` (`{needId, claimId, timeoutSeconds, timeout}`). Run the Lapse update. Condition failure (already delivered): return `{"lapsed": false}`. Success: publish to `ALERTS_TOPIC_ARN` with Subject `Kambal Run: claim lapsed` and Message `<qty> <itemLabel in lower case> for <shelterName> were not delivered in time and are open again. <remaining> left, deadline <h:mm AM/PM IST>.`; return `{"lapsed": true}`.
