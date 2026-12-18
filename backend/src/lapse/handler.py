import os
from datetime import datetime

from botocore.exceptions import ClientError

from common import timeutil
from common.claims import LAPSE, need_key, transition
from common.db import sns, table


def handler(event, context):
    need_id, claim_id = event["needId"], event["claimId"]
    need = table().get_item(Key=need_key(need_id)).get("Item")
    claim = (need or {}).get("claims", {}).get(claim_id)
    if not claim:
        return {"lapsed": False}
    now = timeutil.now()
    try:
        updated = transition(LAPSE, need_id, claim_id, claim["qty"], (":lapsed", "LAPSED"), now)
    except ClientError as e:
        if e.response["Error"]["Code"] != "ConditionalCheckFailedException":
            raise
        return {"lapsed": False}
    deadline = datetime.fromisoformat(updated["deadline"]).astimezone(timeutil.IST)
    deadline = f"{deadline:%I:%M %p}".lstrip("0")
    sns().publish(
        TopicArn=os.environ["ALERTS_TOPIC_ARN"],
        Subject="Kambal Run: claim lapsed",
        Message=(
            f"{claim['qty']} {updated['itemLabel'].lower()} for {updated['shelterName']} were not "
            f"delivered in time and are open again. {updated['remaining']} left, "
            f"deadline {deadline}."
        ),
    )
    return {"lapsed": True}
