"""The points rules. `src/domain/rules.ts` and `ledger.ts` hold the same ones for the screens.

`tests/rules_cases.json` is checked by both sides, so they cannot drift apart unnoticed.
"""

from collections.abc import Iterable
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any
from uuid import UUID

RUPEES_PER_POINT = 10
POINTS_PER_RUPEE = 5
MIN_REDEEM = 100
BILL_CAP_PERCENT = 20
COOLDOWN = timedelta(days=7)
EXPIRY = timedelta(days=180)
EXPIRY_WARNING_DAYS = 30
CODE_LIFE = timedelta(minutes=15)
SILVER, GOLD = 1000, 3000


@dataclass(frozen=True)
class Entry:
    id: UUID | str
    at: datetime
    kind: str
    points: int
    reverses: UUID | str | None = None


@dataclass
class Lot:
    """Points from one line, and how many of them are left."""

    at: datetime
    left: int

    def usable(self, t: datetime) -> bool:
        return self.at + COOLDOWN <= t < self.at + EXPIRY


def points_for(paid: int) -> int:
    return paid // RUPEES_PER_POINT


def to_rupees(points: int) -> int:
    return points // POINTS_PER_RUPEE


def apply_cap(asked: int, bill: int) -> int:
    """Rupees off that the bill allows. The rest of the asked points stay with the customer."""
    return min(to_rupees(asked), bill * BILL_CAP_PERCENT // 100)


def standing(entries: Iterable[Entry]) -> list[Entry]:
    """The lines that still count. A reversed line and its correction cancel out exactly."""
    entries = list(entries)
    gone = {e.reverses for e in entries if e.reverses}
    return [e for e in entries if e.id not in gone and not e.reverses]


def tier_for(lifetime: int) -> dict[str, Any]:
    if lifetime >= GOLD:
        return {"tier": "gold", "nextTier": None, "toNextTier": 0}
    if lifetime >= SILVER:
        return {"tier": "silver", "nextTier": "gold", "toNextTier": GOLD - lifetime}
    return {"tier": "bronze", "nextTier": "silver", "toNextTier": SILVER - lifetime}


def _spend(lots: list[Lot], points: int, at: datetime) -> None:
    for lot in lots:
        if points <= 0:
            return
        if lot.usable(at):
            used = min(lot.left, points)
            lot.left -= used
            points -= used


def lots_of(entries: Iterable[Entry], now: datetime, held: int = 0) -> list[Lot]:
    """What is left of each earning. The oldest usable points go first."""
    lots: list[Lot] = []
    for e in sorted(standing(entries), key=lambda e: e.at):
        if e.kind == "redeem":
            _spend(lots, e.points, e.at)
        elif e.points > 0:
            lots.append(Lot(e.at, e.points))
        else:
            _spend(lots, -e.points, e.at)
    _spend(lots, held, now)
    return lots


def balance_of(entries: Iterable[Entry], now: datetime, held: int = 0) -> dict[str, Any]:
    """Works a balance out from the whole ledger. `held` is tied up in a code that is still waiting."""
    entries = list(entries)
    lots = lots_of(entries, now, held)
    lifetime = sum(e.points for e in standing(entries) if e.kind != "redeem")

    def days_to(t: datetime) -> int:
        return -((now - t) // timedelta(days=1))

    b = {"available": 0, "pending": 0, "pendingDays": 0, "expiring": 0, "expiringDays": 0}
    for lot in lots:
        unlocks, expires = days_to(lot.at + COOLDOWN), days_to(lot.at + EXPIRY)
        if lot.left == 0 or expires <= 0:
            continue
        if unlocks > 0:
            b["pendingDays"] = b["pendingDays"] or unlocks
            b["pending"] += lot.left
            continue
        b["available"] += lot.left
        if expires <= EXPIRY_WARNING_DAYS:
            b["expiringDays"] = b["expiringDays"] or expires
            b["expiring"] += lot.left

    def usable_at(t: datetime) -> int:
        return sum(lot.left for lot in lots if lot.usable(t))

    unlock_times = [t for lot in lots if (t := lot.at + COOLDOWN) > now]
    ready = next((t for t in [now, *unlock_times] if usable_at(t) >= MIN_REDEEM), None)
    if ready is None:
        # Points from spending today unlock after the cooldown, next to whatever is still valid then.
        short = MIN_REDEEM - usable_at(now + COOLDOWN)
        progress = {"redeemDays": None, "spendMore": short * RUPEES_PER_POINT}
    else:
        progress = {"redeemDays": days_to(ready), "spendMore": 0}
    return {**b, **progress, "lifetime": lifetime, **tier_for(lifetime)}
