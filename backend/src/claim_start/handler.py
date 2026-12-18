from botocore.exceptions import ClientError

from common.claims import SFN_IGNORED, need_key
from common.db import sfn, table


def _send(call, **kw):
    try:
        call(**kw)
    except ClientError as e:
        if e.response["Error"]["Code"] not in SFN_IGNORED:
            raise


def handler(event, context):
    token = event["taskToken"]
    try:
        item = table().update_item(
            Key=need_key(event["needId"]),
            UpdateExpression="SET claims.#c.taskToken = :t",
            ConditionExpression="attribute_exists(claims.#c)",
            ExpressionAttributeNames={"#c": event["claimId"]},
            ExpressionAttributeValues={":t": token},
            ReturnValues="ALL_NEW",
        )["Attributes"]
    except ClientError as e:
        if e.response["Error"]["Code"] != "ConditionalCheckFailedException":
            raise
        return _send(sfn().send_task_failure, taskToken=token, error="ClaimNotOpen")
    status = item["claims"][event["claimId"]]["status"]
    if status == "DELIVERED":
        _send(sfn().send_task_success, taskToken=token, output="{}")
    elif status == "LAPSED":
        _send(sfn().send_task_failure, taskToken=token, error="ClaimNotOpen")
