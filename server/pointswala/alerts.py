"""The customer's alerts. They are worked out from the ledger, so they always agree with it."""

from datetime import datetime, timedelta
from typing import Any

from .ledger import Row, lines
from .rules import EXPIRY, EXPIRY_WARNING_DAYS, balance_of, lots_of, standing, tier_for

KEEP = timedelta(days=30)


def alerts_for(wallets: dict[Any, list[Row]], held: dict, issues: list[Row], now: datetime) -> list[dict[str, Any]]:
    """Each alert has `at`, shown to the customer, and `since`, when it reached the server."""
    found = []

    def add(kind: str, key: object, shop_id: object, at: datetime, since: datetime, **more: Any) -> None:
        found.append({"id": f"{kind}-{key}", "kind": kind, "shopId": str(shop_id), "at": at, "since": since, **more})

    for wallet_id, rows in wallets.items():
        shop_id = rows[0]["shop_id"]
        entries, created = lines(rows), {r["id"]: r["created_at"] for r in rows}
        lifetime = 0
        for e in sorted(standing(entries), key=lambda e: e.at):
            if e.kind == "redeem":
                continue
            before, lifetime = tier_for(lifetime)["tier"], lifetime + e.points
            tier = tier_for(lifetime)["tier"]
            if created[e.id] < now - KEEP:
                continue
            if e.kind == "earn":
                add("earned", e.id, shop_id, e.at, created[e.id], points=e.points)
            if e.points > 0 and tier != before:
                add("tier", e.id, shop_id, e.at, created[e.id], tier=tier)

        held_here = held.get(wallet_id, 0)
        balance = balance_of(entries, now, held_here)
        if balance["expiring"]:
            first = next(x for x in lots_of(entries, now, held_here) if x.left and x.usable(now))
            warned = first.at + EXPIRY - timedelta(days=EXPIRY_WARNING_DAYS)
            # One per batch of points, so it is unread once and not every day.
            key = f"{wallet_id}-{int(first.at.timestamp())}"
            add("expiring", key, shop_id, warned, warned, points=balance["expiring"], days=balance["expiringDays"])

    for i in issues:
        if i["resolved_at"] and i["resolved_at"] > now - KEEP:
            add("resolved", i["id"], i["shop_id"], i["resolved_at"], i["resolved_at"], issueId=str(i["id"]))
    return sorted(found, key=lambda a: a["at"], reverse=True)
