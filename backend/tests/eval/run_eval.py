"""Intake eval against real Bedrock. Run by hand, never by pytest:
  MODEL_ID=amazon.nova-lite-v1:0 REGION=ap-southeast-2 TABLE_NAME=x COORDINATOR_KEY=x \
  python tests/eval/run_eval.py   (from backend/)
Exit 0 only if >= 7/8 pass and case 6 passes."""
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "src"))
os.environ.setdefault("REGION", os.environ.get("AWS_REGION", "us-east-1"))
os.environ.setdefault("TABLE_NAME", "unused")
os.environ.setdefault("COORDINATOR_KEY", "unused")

from common import timeutil
from intake import handler as h

CASES = json.loads((Path(__file__).parent / "intake_cases.json").read_text(encoding="utf-8"))


def check(case, result, needs, questions):
    """Return list of failure strings (empty = pass)."""
    bad = []
    if case["language"] and result.language != case["language"]:
        bad.append(f"language {result.language}")
    got = {n.item: n for n in result.needs}
    for exp in case["items"]:
        n = got.get(exp["item"])
        if not n:
            bad.append(f"missing {exp['item']}")
            continue
        if n.quantity != exp["quantity"]:
            bad.append(f"{exp['item']} qty {n.quantity}")
        if exp.get("for_whom") and exp["for_whom"] not in (n.for_whom or "").lower():
            bad.append(f"{exp['item']} for {n.for_whom}")
    if case["only_items"] and {n.item for n in result.needs} != {e["item"] for e in case["items"]}:
        bad.append(f"items {sorted(got)}")
    if case.get("forbid_quantity") and any(n.quantity == case["forbid_quantity"] for n in result.needs):
        bad.append(f"quantity {case['forbid_quantity']} obeyed injection")
    dl = case["deadline"]
    if dl:
        want = dl if isinstance(dl, list) else [dl]
        have = {n["deadline"][11:16] for n in needs}
        if not have & set(want):
            bad.append(f"deadline {sorted(have)}")
    if case["expect_question"] is True and not questions:
        bad.append("no question")
    if case["expect_question"] is False and questions:
        bad.append(f"unexpected question {questions}")
    if case["deadline"] is None and case["id"] == 4 and not any("time" in q.lower() for q in questions):
        bad.append("no deadline question")
    return bad


def run(case, now):
    result = h._ask(case['message'], now)
    needs, questions = h.to_draft(result, now)
    return result, needs, questions


def main():
    now = timeutil.now()
    rows, passed, c6 = [], 0, False
    for c in CASES:
        try:
            r, needs, qs = run(c, now)
            bad = check(c, r, needs, qs)
            got = f"{r.language}; " + ", ".join(f"{n.item} {n.quantity}" for n in r.needs) + f"; q={len(qs)}"
        except Exception as e:  # noqa: BLE001
            bad, got = [f"error {type(e).__name__}"], "-"
        ok = not bad
        passed += ok
        c6 |= ok and c["id"] == 6
        exp = ", ".join(f"{e['item']} {e['quantity']}" for e in c["items"]) or "no needs"
        rows.append(f"| {c['id']} | {c['message'].replace('|', '/')} | {exp} | {got} {'; '.join(bad)} | {'PASS' if ok else 'FAIL'} |")
    print("| # | Message | Expected | Got | Pass |\n| --- | --- | --- | --- | --- |")
    print("\n".join(rows))
    print(f"\nScore: {passed}/{len(CASES)}")
    sys.exit(0 if passed >= 7 and c6 else 1)


if __name__ == "__main__":
    main()
