"""Write the four simulated shelters and tonight's sample needs. Env: TABLE_NAME, AWS_REGION, KR_ALERT_EMAIL."""
import os
import sys
from pathlib import Path

import boto3
from ulid import ULID

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend" / "src"))
from common.timeutil import iso, night_id, now, resolve_deadline

SHELTERS = [
    ("shelter-a", "Shelter A (simulated)", "Kashmere Gate"),
    ("shelter-b", "Shelter B (simulated)", "Nizamuddin"),
    ("shelter-c", "Shelter C (simulated)", "Sarai Kale Khan"),
    ("shelter-d", "Shelter D (simulated)", "Yamuna Pushta"),
]
# shelter, item, label, qty, forWhom, deadline, original text, language
NEEDS = [
    ("shelter-b", "blanket", "Blankets", 40, None, "22:00",
     "We need 40 blankets by 10 PM tonight, it is very cold.", "english"),
    ("shelter-c", "quilt", "Quilts", 15, "children", "23:30",
     "Aaj raat bachon ke liye 15 razai chahiye, 11:30 baje tak.", "hinglish"),
    ("shelter-c", "cap", "Caps", 10, "children", "23:30",
     "Bachon ke liye 10 topi bhi chahiye, 11:30 baje tak.", "hinglish"),
    ("shelter-d", "socks", "Socks", 20, "elderly", "23:00",
     "20 pairs of socks for the elderly by 11 PM please.", "english"),
]


def need_item(t, sid, key, label, qty, whom, deadline, text, lang):
    """A full Need item; deadline is an ISO string."""
    nid, night = str(ULID()), night_id(t)
    shelter = next(s for s in SHELTERS if s[0] == sid)
    return {
        "pk": f"NEED#{nid}", "sk": "META", "needId": nid, "shelterId": sid,
        "shelterName": shelter[1], "shelterArea": shelter[2], "nightId": night,
        "item": key, "itemLabel": label, "forWhom": whom, "total": qty, "remaining": qty,
        "pending": 0, "delivered": 0, "deadline": deadline, "originalText": text,
        "language": lang, "createdAt": iso(t), "claims": {},
        "gsi1pk": f"NIGHT#{night}", "gsi1sk": f"{deadline}#{nid}"}


def seed(table):
    t = now()
    email = os.environ.get("KR_ALERT_EMAIL")
    for sid, name, area in SHELTERS:
        item = {"pk": f"SHELTER#{sid}", "sk": "META", "shelterId": sid, "name": name,
                "area": area, "city": "Delhi", "simulated": True}
        if email:
            item["caretakerEmail"] = email
        table.put_item(Item=item)
        print("shelter", sid, name)
    for sid, key, label, qty, whom, hhmm, text, lang in NEEDS:
        item = need_item(t, sid, key, label, qty, whom, iso(resolve_deadline(hhmm, t)), text, lang)
        table.put_item(Item=item)
        print("need", sid, qty, key, "by", item["deadline"])


def get_table():
    return boto3.resource("dynamodb", region_name=os.environ.get("AWS_REGION")).Table(
        os.environ.get("TABLE_NAME", "kambal-run"))


if __name__ == "__main__":
    seed(get_table())
