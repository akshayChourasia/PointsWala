"""What the customer screens ask for. Matches `src/api/types.ts`."""

from typing import Annotated, Any, Literal
from uuid import UUID

from fastapi import APIRouter
from psycopg.errors import UniqueViolation
from pydantic import BaseModel, StringConstraints

from .alerts import alerts_for
from .keys import discount_code
from .ledger import (
    by_wallet,
    entry_json,
    held_by_wallet,
    issue_json,
    lines,
    lock_wallet,
    redemption_json,
    wallet_balance,
)
from .rules import CODE_LIFE, MIN_REDEEM, balance_of
from .shops import shop_json
from .web import Customer, Db, Name, Now, ms, no

OPEN_ISSUES = 10

router = APIRouter(prefix="/v1")

MY_ENTRIES = """select e.* from entries e join wallets w on w.id = e.wallet_id
                where w.person_id = %s order by e.at desc, e.seq desc"""
MY_ISSUES = """select i.* from issues i join wallets w on w.id = i.wallet_id
               where w.person_id = %s order by i.created_at desc"""


@router.get("/shops")
def shops(db: Db) -> list[dict[str, Any]]:
    """Open to everyone, so people can look before they sign in."""
    return [shop_json(s) for s in db.execute("select * from shops where active order by walk_minutes, name")]


class Me(BaseModel):
    name: Name


@router.patch("/me", status_code=204)
def set_name(body: Me, me: Customer, db: Db) -> None:
    db.execute("update people set name = %s where id = %s", [body.name, me.person_id])


@router.get("/wallets")
def wallets(me: Customer, db: Db, now: Now) -> list[dict[str, Any]]:
    mine = by_wallet(db.execute(MY_ENTRIES, [me.person_id]))
    held = held_by_wallet(db, now, person_id=me.person_id)
    rows = db.execute(
        """select s.*, w.id as wallet_id from shops s join wallets w on w.shop_id = s.id
           where w.person_id = %s order by s.walk_minutes, s.name""",
        [me.person_id],
    )
    return [
        {"shop": shop_json(s), "balance": balance_of(lines(mine[w]), now, held.get(w, 0))}
        for s in rows
        if (w := s["wallet_id"]) in mine
    ]


@router.get("/entries")
def entries(me: Customer, db: Db) -> list[dict[str, Any]]:
    return [entry_json(r, for_shop=False) for r in db.execute(MY_ENTRIES, [me.person_id])]


@router.get("/alerts")
def alerts(me: Customer, db: Db, now: Now) -> dict[str, Any]:
    mine = by_wallet(db.execute(MY_ENTRIES, [me.person_id]))
    issues = db.execute(MY_ISSUES, [me.person_id]).fetchall()
    found = alerts_for(mine, held_by_wallet(db, now, person_id=me.person_id), issues, now)
    read = db.execute("select alerts_read_at from people where id = %s", [me.person_id]).fetchone()["alerts_read_at"]
    return {
        "items": [{**{k: v for k, v in a.items() if k != "since"}, "at": ms(a["at"])} for a in found],
        "unread": any(a["since"] > read for a in found),
    }


@router.post("/alerts/read", status_code=204)
def read_alerts(me: Customer, db: Db, now: Now) -> None:
    db.execute("update people set alerts_read_at = %s where id = %s", [now, me.person_id])


@router.get("/redemptions/waiting")
def waiting(me: Customer, db: Db, now: Now) -> dict[str, Any] | None:
    r = db.execute(
        "select * from redemptions where person_id = %s and status = 'waiting' and expires_at > %s",
        [me.person_id, now],
    ).fetchone()
    return r and redemption_json(r, now)


@router.get("/redemptions/{id}")
def redemption(id: UUID, me: Customer, db: Db, now: Now) -> dict[str, Any] | None:
    r = db.execute("select * from redemptions where id = %s and person_id = %s", [id, me.person_id]).fetchone()
    return r and redemption_json(r, now)


class NewRedemption(BaseModel):
    shopId: UUID
    points: int


@router.post("/redemptions")
def create_redemption(body: NewRedemption, me: Customer, db: Db, now: Now) -> dict[str, Any]:
    w = db.execute(
        """select w.id from wallets w join shops s on s.id = w.shop_id
           where w.person_id = %s and w.shop_id = %s and s.active""",
        [me.person_id, body.shopId],
    ).fetchone()
    if not w:
        raise no(409, "points_not_available")
    lock_wallet(db, w["id"])
    db.execute(
        "update redemptions set status = 'expired' where person_id = %s and status = 'waiting' and expires_at <= %s",
        [me.person_id, now],
    )
    if db.execute("select 1 from redemptions where person_id = %s and status = 'waiting'", [me.person_id]).fetchone():
        raise no(409, "code_waiting")
    if not MIN_REDEEM <= body.points <= wallet_balance(db, w["id"], now)["available"]:
        raise no(409, "points_not_available")
    for _ in range(5):
        try:
            with db.transaction():
                r = db.execute(
                    """insert into redemptions (person_id, shop_id, wallet_id, code, asked, created_at, expires_at)
                       values (%s, %s, %s, %s, %s, %s, %s) returning *""",
                    [me.person_id, body.shopId, w["id"], discount_code(), body.points, now, now + CODE_LIFE],
                ).fetchone()
                return redemption_json(r, now)
        except UniqueViolation as e:
            if e.diag.constraint_name != "redemptions_waiting_code":
                raise no(409, "code_waiting") from e
    raise no(503, "try_again")


@router.post("/redemptions/{id}/cancel", status_code=204)
def cancel_redemption(id: UUID, me: Customer, db: Db) -> None:
    db.execute(
        "update redemptions set status = 'cancelled' where id = %s and person_id = %s and status = 'waiting'",
        [id, me.person_id],
    )


@router.get("/issues")
def issues(me: Customer, db: Db) -> list[dict[str, Any]]:
    return [issue_json(i) for i in db.execute(MY_ISSUES, [me.person_id])]


class NewIssue(BaseModel):
    shopId: UUID
    type: Literal["missing", "balance", "redeem", "other"]
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]


@router.post("/issues")
def create_issue(body: NewIssue, me: Customer, db: Db, now: Now) -> dict[str, Any]:
    w = db.execute(
        """select w.id, (select count(*) from issues i where i.wallet_id = w.id and i.resolved_at is null) as open
           from wallets w where w.person_id = %s and w.shop_id = %s""",
        [me.person_id, body.shopId],
    ).fetchone()
    if not w:
        raise no(409, "not_your_shop")
    if w["open"] >= OPEN_ISSUES:
        raise no(429, "too_many")
    row = db.execute(
        "insert into issues (wallet_id, shop_id, type, text, created_at) values (%s, %s, %s, %s, %s) returning *",
        [w["id"], body.shopId, body.type, body.text, now],
    ).fetchone()
    return issue_json(row)
