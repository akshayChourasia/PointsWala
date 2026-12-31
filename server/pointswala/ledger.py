"""Reading and adding ledger lines."""

from collections import defaultdict
from collections.abc import Iterable
from datetime import datetime
from typing import Any
from uuid import UUID

from .db import Conn
from .rules import Entry, balance_of
from .web import ms

Row = dict[str, Any]


def lock_wallet(db: Conn, wallet_id: UUID) -> None:
    """Whoever takes points out holds this first, so the same points are never used twice."""
    db.execute("select 1 from wallets where id = %s for update", [wallet_id])


def wallet_of(db: Conn, person_id: UUID, shop_id: UUID) -> UUID:
    return db.execute(
        """insert into wallets (person_id, shop_id) values (%s, %s)
           on conflict (person_id, shop_id) do update set shop_id = excluded.shop_id returning id""",
        [person_id, shop_id],
    ).fetchone()["id"]


def add_line(db: Conn, **line: Any) -> UUID | None:
    """Returns nothing when the phone already sent this line."""
    names = ", ".join(line)
    row = db.execute(
        f"insert into entries ({names}) values ({', '.join(['%s'] * len(line))}) "  # noqa: S608 - names come from code
        "on conflict (shop_id, client_id) do nothing returning id",
        list(line.values()),
    ).fetchone()
    return row and row["id"]


def lines(rows: Iterable[Row]) -> list[Entry]:
    return [Entry(r["id"], r["at"], r["kind"], r["points"], r["reverses"]) for r in rows]


def held_by_wallet(db: Conn, now: datetime, *, person_id: UUID | None = None, shop_id: UUID | None = None) -> dict:
    rows = db.execute(
        """select wallet_id, asked from redemptions where status = 'waiting' and expires_at > %s
           and (person_id = %s or shop_id = %s)""",
        [now, person_id, shop_id],
    )
    return {r["wallet_id"]: r["asked"] for r in rows}


def by_wallet(rows: Iterable[Row]) -> dict[UUID, list[Row]]:
    groups: dict[UUID, list[Row]] = defaultdict(list)
    for r in rows:
        groups[r["wallet_id"]].append(r)
    return groups


def wallet_balance(db: Conn, wallet_id: UUID, now: datetime, *, count_waiting: bool = True) -> dict[str, Any]:
    rows = db.execute("select * from entries where wallet_id = %s order by seq", [wallet_id]).fetchall()
    held = (
        count_waiting
        and db.execute(
            "select asked from redemptions where wallet_id = %s and status = 'waiting' and expires_at > %s",
            [wallet_id, now],
        ).fetchone()
    )
    return balance_of(lines(rows), now, held["asked"] if held else 0)


def entry_json(r: Row, *, for_shop: bool) -> dict[str, Any]:
    """Only the shop is shown who added a line."""
    e = {"id": str(r["id"]), "shopId": str(r["shop_id"]), "at": ms(r["at"]), "kind": r["kind"], "points": r["points"]}
    if for_shop:
        e |= {"by": r["by_name"], "customerId": str(r["wallet_id"])}
    for name, column in (("bill", "bill"), ("asked", "asked"), ("reason", "reason")):
        if r[column] is not None:
            e[name] = r[column]
    for name, column in (("reverses", "reverses"), ("discountId", "discount_id")):
        if r[column] is not None:
            e[name] = str(r[column])
    return e


def redemption_json(r: Row, now: datetime) -> dict[str, Any]:
    late = r["status"] == "waiting" and r["expires_at"] <= now
    out = {
        "id": str(r["id"]),
        "shopId": str(r["shop_id"]),
        "code": r["code"],
        "asked": r["asked"],
        "expiresAt": ms(r["expires_at"]),
        "status": "expired" if late else r["status"],
    }
    return out | ({"bill": r["bill"], "applied": r["applied"], "earned": r["earned"]} if r["bill"] else {})


def issue_json(r: Row) -> dict[str, Any]:
    out = {
        "id": str(r["id"]),
        "shopId": str(r["shop_id"]),
        "type": r["type"],
        "text": r["text"],
        "at": ms(r["created_at"]),
    }
    if r["resolved_at"]:
        out |= {"resolvedAt": ms(r["resolved_at"]), "reply": {"text": r["reply"], "at": ms(r["resolved_at"])}}
    return out
