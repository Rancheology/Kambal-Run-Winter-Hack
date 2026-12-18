import os
from functools import cache

import boto3


@cache
def table():
    return boto3.resource("dynamodb", region_name=os.environ.get("REGION")).Table(
        os.environ["TABLE_NAME"]
    )


@cache
def sfn():
    return boto3.client("stepfunctions", region_name=os.environ.get("REGION"))


@cache
def sns():
    return boto3.client("sns", region_name=os.environ.get("REGION"))
