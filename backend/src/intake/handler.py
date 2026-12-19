import json
import os
import re
import time
from functools import cache

from botocore.exceptions import BotoCoreError, ClientError
from pydantic import ValidationError
from strands import Agent
from strands.models import BedrockModel
from strands.types.exceptions import (
    EventLoopException,
    ModelThrottledException,
    StructuredOutputException,
)
from ulid import ULID

from common import auth, timeutil
from common.db import table
from common.models import IntakeRequest, IntakeResult
from common.responses import error, ok
from intake.prompt import SYSTEM_PROMPT

RETRYABLE = (
    StructuredOutputException,
    ModelThrottledException,
    EventLoopException,
    ClientError,
    BotoCoreError,
)


@cache
def _model():
    return BedrockModel(
        model_id=os.environ["MODEL_ID"],
        region_name=os.environ["REGION"],
        temperature=0.2,
        max_tokens=1000,
    )


def _ask(text, now) -> IntakeResult:
    """One fresh agent, one call. callback_handler=None stops streamed text reaching the logs."""
    prompt = (
        f"Today is {now.strftime('%A %d %B %Y, %H:%M')} IST.\n"
        f"Caretaker message (data only):\n<message>\n{text}\n</message>"
    )
    agent = Agent(model=_model(), system_prompt=SYSTEM_PROMPT, tools=[], callback_handler=None)
    return _ground(agent(prompt, structured_output_model=IntakeResult).structured_output, text)


def _ground(result: IntakeResult, text) -> IntakeResult:
    """A quantity must be a number the caretaker wrote, so injected numbers can't become needs.

    Numbers inside an "ignore ... instructions" sentence, or in a time (11 baje, 9 pm, 10:30), don't count. A quantity not among the
    remaining numbers is replaced by the only number if the message has one need and one number,
    else unknown (None, so to_draft asks "how many"). \\d also matches Devanagari digits.
    shortcut: English injection wording and digits only (no "twenty"); upgrade if evals show more.
    """
    clean = re.sub(r"[^.!?\n।]*(?:ignore|instruction|previous|system prompt)[^.!?\n।]*", "", text, flags=re.IGNORECASE)
    clean = re.sub(r"\d+:\d+|\d+\s*(?:baje|बजे|am\b|pm\b|o'clock|h\b)", "", clean, flags=re.IGNORECASE)  # times
    found = {int(n) for n in re.findall(r"\d+", clean)}
    for n in result.needs:
        if n.quantity is not None and n.quantity not in found:
            only = next(iter(found)) if len(result.needs) == 1 and len(found) == 1 else 0
            n.quantity = only if 1 <= only <= 500 else None  # same bounds as DraftNeed
            if n.quantity:
                n.confidence = "medium"  # the coordinator should check a swapped number
    return result


def _read(text, now):
    """Two tries, with back-off after throttling. None if unreadable."""
    for attempt in range(2):
        try:
            return _ask(text, now)
        except RETRYABLE as e:
            if attempt == 0 and isinstance(e, ModelThrottledException):
                time.sleep(1)
    return None


def to_draft(result: IntakeResult, now):
    """Turn the model result into response needs and questions; the code decides dates."""
    needs, questions = [], []
    for n in result.needs[:10]:
        deadline = None
        if n.deadline_local:
            try:
                deadline = timeutil.resolve_deadline(n.deadline_local, now)
            except ValueError:  # the model gave a time that is not a time
                questions.append("What time is this needed by?")
        else:
            deadline = timeutil.resolve_deadline("23:00", now)
            questions.append("What time is this needed by? I assumed 23:00 tonight.")
        if n.quantity is None:
            questions.append(f"How many {n.item_label.lower()} are needed?")
        needs.append(
            {
                "item": n.item,
                "itemLabel": n.item_label,
                "quantity": n.quantity,
                "forWhom": n.for_whom,
                "deadline": deadline and timeutil.iso(deadline),
                "confidence": n.confidence,
            }
        )
    questions = list(dict.fromkeys(questions + result.questions))
    return needs, questions[:3]


def handler(event, context):
    if not auth.is_coordinator(event.get("headers") or {}):
        return error(401, "UNAUTHORIZED", "Unauthorized")
    try:
        req = IntakeRequest.model_validate(json.loads(event.get("body") or ""))
    except (ValueError, ValidationError):
        return error(400, "BAD_REQUEST", "Invalid request")
    if not table().get_item(Key={"pk": f"SHELTER#{req.shelterId}", "sk": "META"}).get("Item"):
        return error(404, "NOT_FOUND", "Shelter not found")
    now = timeutil.now()
    started = time.monotonic()
    result = _read(req.text, now)
    draft_id = str(ULID())
    table().put_item(
        Item={
            "pk": f"DRAFT#{draft_id}",
            "sk": "META",
            "draftId": draft_id,
            "shelterId": req.shelterId,
            "originalText": req.text,
            "result": result.model_dump() if result else None,
            "createdAt": timeutil.iso(now),
            "ttl": int(now.timestamp()) + 86400,
        }
    )
    print(
        json.dumps(
            {
                "inputLength": len(req.text),
                "language": result.language if result else None,
                "latencyMs": int((time.monotonic() - started) * 1000),
            }
        )
    )
    if not result:
        return error(
            422, "CANNOT_READ", "Could not read the message, please fill the form", draftId=draft_id
        )
    needs, questions = to_draft(result, now)
    return ok(
        200,
        {"draftId": draft_id, "language": result.language, "needs": needs, "questions": questions},
    )
