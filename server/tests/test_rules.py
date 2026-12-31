import json
from datetime import UTC, datetime
from pathlib import Path

from pointswala.rules import Entry, apply_cap, balance_of


def test_agrees_with_the_screens():
    """The same file is checked against the TypeScript rules in src/domain/shared.test.ts."""

    def when(t):
        return datetime.fromtimestamp(t / 1000, UTC)

    cases = json.loads((Path(__file__).parent / "rules_cases.json").read_text())
    for case in cases["balances"]:
        entries = [Entry(e["id"], when(e["at"]), e["kind"], e["points"], e.get("reverses")) for e in case["entries"]]
        assert balance_of(entries, when(case["now"]), case["held"]) == case["balance"]
    for asked, bill, rupees in cases["caps"]:
        assert apply_cap(asked, bill) == rupees
