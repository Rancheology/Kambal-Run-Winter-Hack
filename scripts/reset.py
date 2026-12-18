"""Delete every item in the kambal-run table, then re-seed. Never deletes the table."""
import sys

from seed import get_table, seed


def reset(table):
    if table.name != "kambal-run":
        sys.exit(f"refusing: table is {table.name!r}, not 'kambal-run'")
    n, kwargs = 0, {"ProjectionExpression": "pk, sk"}
    with table.batch_writer() as batch:
        while True:
            page = table.scan(**kwargs)
            for i in page["Items"]:
                batch.delete_item(Key={"pk": i["pk"], "sk": i["sk"]})
                n += 1
            if "LastEvaluatedKey" not in page:
                break
            kwargs["ExclusiveStartKey"] = page["LastEvaluatedKey"]
    print("deleted", n, "items")
    seed(table)


if __name__ == "__main__":
    reset(get_table())
