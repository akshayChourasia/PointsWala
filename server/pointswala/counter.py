"""What the shopkeeper screens ask for. Matches `src/api/shopTypes.ts`.

`Counter` endpoints also work while the phone is left with staff. `Owner` ones do not.
Every query names the shop of the session, so one shop can never reach another's data.
"""

from datetime import UTC, datetime, timedelta
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter
from psycopg.errors import UniqueViolation
from pydantic import BaseModel, Field, StringConstraints

from .keys import OFFLINE_ROUNDS, mac
from .ledger import (
    Row,
    add_line,
    by_wallet,
    entry_json,
    held_by_wallet,
    issue_json,
    lines,
    lock_wallet,
    redemption_json,
    wallet_balance,
    wallet_of,
)
from .rules import COOLDOWN, POINTS_PER_RUPEE, apply_cap, balance_of, points_for
from .shops import give_pin, shop_json
from .web import Config, Counter, Db, Name, Now, Owner, Phone, Reason, ms, no

# While staff hold the phone, it is sent only what adding a bill needs.
STAFF_CUSTOMERS = 6
STAFF_ENTRIES = timedelta(minutes=10)

# Seconds to wait after each fifth wrong PIN within a day.
PIN_TRIES = 5
PIN_WAITS = (30, 30, 300, 3600)
# How long after the owner's PIN the phone can still be taken out of counter mode.
OWNER_PIN_LIFE = timedelta(minutes=10)

router = APIRouter(prefix="/v1/shop")

Bill = Annotated[int, Field(ge=1, le=999_999)]


@router.get("")
def shop(s: Counter, db: Db) -> dict[str, Any]:
    return shop_json(db.execute("select * from shops where id = %s", [s.shop_id]).fetchone())


def _customers(db: Db, now: datetime, shop_id: UUID, where: str = "", args: tuple = ()) -> list[dict[str, Any]]:
    people = db.execute(
        f"""select w.id, p.name, p.phone from wallets w join people p on p.id = w.person_id
            where w.shop_id = %s {where}""",  # noqa: S608 - `where` comes from code
        [shop_id, *args],
    ).fetchall()
    rows = db.execute("select * from entries where wallet_id = any(%s) order by seq", [[p["id"] for p in people]])
    groups = by_wallet(rows)
    held = held_by_wallet(db, now, shop_id=shop_id)
    found = [
        {
            "id": str(p["id"]),
            "name": p["name"],
            "phone": p["phone"],
            "balance": balance_of(lines(groups[p["id"]]), now, held.get(p["id"], 0)),
            "lastAt": ms(max(r["at"] for r in groups[p["id"]])),
        }
        for p in people
        if p["id"] in groups
    ]
    return sorted(found, key=lambda c: c["lastAt"], reverse=True)


@router.get("/customers")
def customers(s: Counter, db: Db, now: Now) -> list[dict[str, Any]]:
    if not s.locked:
        return _customers(db, now, s.shop_id)
    recent = """and w.id in (select wallet_id from entries where shop_id = %s
                             group by wallet_id order by max(at) desc limit %s)"""
    return _customers(db, now, s.shop_id, recent, (s.shop_id, STAFF_CUSTOMERS))


@router.get("/customers/by-phone/{phone}")
def customer_by_phone(phone: Phone, s: Counter, db: Db, now: Now) -> dict[str, Any] | None:
    return next(iter(_customers(db, now, s.shop_id, "and p.phone = %s", (phone,))), None)


@router.get("/entries")
def entries(s: Counter, db: Db, now: Now) -> list[dict[str, Any]]:
    since = now - STAFF_ENTRIES if s.locked else datetime.min.replace(tzinfo=UTC)
    rows = db.execute(
        "select * from entries where shop_id = %s and at > %s order by at desc, seq desc", [s.shop_id, since]
    )
    return [entry_json(r, for_shop=True) for r in rows]


class NewBill(BaseModel):
    id: Annotated[str, StringConstraints(min_length=1, max_length=60)]
    phone: Phone
    bill: Bill
    at: int
    by: Name


@router.post("/bills", status_code=204)
def add_bill(body: NewBill, s: Counter, db: Db, now: Now) -> None:
    points = points_for(body.bill)
    if points == 0:
        raise no(422, "bill_too_small")
    # A bill saved without signal keeps its own time. A time that cannot be right, because the phone's clock is
    # wrong or the bill is older than the cooldown, becomes now: otherwise its points would be usable at once.
    at = now
    if ms(now - COOLDOWN) < body.at < ms(now):
        at = datetime.fromtimestamp(body.at / 1000, UTC)
    person = db.execute(
        "insert into people (phone) values (%s) on conflict (phone) do update set phone = excluded.phone returning id",
        [body.phone],
    ).fetchone()
    add_line(
        db,
        wallet_id=wallet_of(db, person["id"], s.shop_id),
        shop_id=s.shop_id,
        at=at,
        created_at=now,
        kind="earn",
        points=points,
        bill=body.bill,
        by_name=body.by,
        session_id=s.id,
        client_id=body.id,
    )


@router.get("/codes/{code}")
def find_code(code: str, s: Counter, db: Db, now: Now) -> dict[str, Any]:
    r = db.execute(
        """select r.*, p.name, p.phone from redemptions r join people p on p.id = r.person_id
           where code = %s order by r.created_at desc limit 1""",
        [code],
    ).fetchone()
    if not r:
        return {"problem": "unknown"}
    if r["shop_id"] != s.shop_id:
        return {"problem": "otherShop"}
    found = redemption_json(r, now)
    if found["status"] != "waiting":
        return {"problem": "used" if found["status"] == "approved" else "ended"}
    return {"redemption": found, "customer": {"name": r["name"], "phone": r["phone"]}}


class Approval(BaseModel):
    bill: Bill
    by: Name


@router.post("/redemptions/{id}/approve")
def approve(id: UUID, body: Approval, s: Counter, db: Db, now: Now) -> dict[str, Any]:
    mine = "select * from redemptions where id = %s and shop_id = %s"
    r = db.execute(mine, [id, s.shop_id]).fetchone()
    if not r:
        raise no(409, "code_not_usable")
    lock_wallet(db, r["wallet_id"])
    r = db.execute(mine + " for update", [id, s.shop_id]).fetchone()
    if r["status"] == "approved" and r["bill"] == body.bill:
        # The first answer was lost on the way. Tell the counter again, and change nothing.
        return redemption_json(r, now)
    # A correction since the code was made can leave fewer points than were asked for.
    left = wallet_balance(db, r["wallet_id"], now, count_waiting=False)["available"]
    rupees = apply_cap(min(r["asked"], left), body.bill)
    if redemption_json(r, now)["status"] != "waiting" or rupees < 1:
        raise no(409, "code_not_usable")
    paid = body.bill - rupees
    earned = points_for(paid)
    line = {
        "wallet_id": r["wallet_id"],
        "shop_id": s.shop_id,
        "at": now,
        "created_at": now,
        "by_name": body.by,
        "session_id": s.id,
    }
    discount = add_line(db, **line, kind="redeem", points=rupees * POINTS_PER_RUPEE, asked=r["asked"], bill=body.bill)
    if earned:
        add_line(db, **line, kind="earn", points=earned, bill=paid, discount_id=discount)
    done = db.execute(
        """update redemptions set status = 'approved', bill = %s, applied = %s, earned = %s
           where id = %s returning *""",
        [body.bill, rupees, earned, id],
    ).fetchone()
    return redemption_json(done, now)


class Correction(BaseModel):
    customerId: UUID
    points: Annotated[int, Field(ge=-99_999, le=99_999)]
    reason: Reason
    by: Name
    reverses: UUID | None = None


@router.post("/corrections", status_code=204)
def correct(body: Correction, s: Owner, db: Db, now: Now) -> None:
    if not db.execute("select 1 from wallets where id = %s and shop_id = %s", [body.customerId, s.shop_id]).fetchone():
        raise no(409, "not_your_customer")
    lock_wallet(db, body.customerId)
    line = {
        "wallet_id": body.customerId,
        "shop_id": s.shop_id,
        "at": now,
        "created_at": now,
        "kind": "adjust",
        "reason": body.reason,
        "by_name": body.by,
        "session_id": s.id,
    }
    if body.reverses is None:
        if body.points == 0 or -body.points > wallet_balance(db, body.customerId, now)["available"]:
            raise no(409, "points_not_available")
        add_line(db, **line, points=body.points)
        return
    # Taking back a discount also takes back the points that its bill earned.
    rows = db.execute(
        """select e.*, exists (select 1 from entries r where r.reverses = e.id) as gone from entries e
           where wallet_id = %s and (id = %s or discount_id = %s)""",
        [body.customerId, body.reverses, body.reverses],
    ).fetchall()
    target: Row | None = next((r for r in rows if r["id"] == body.reverses), None)
    if not target or target["gone"] or target["reverses"]:
        raise no(409, "cannot_take_back")
    for r in rows:
        if not r["gone"]:
            points = r["points"] if r["kind"] == "redeem" else -r["points"]
            add_line(db, **line, points=points, reverses=r["id"])


@router.get("/issues")
def issues(s: Owner, db: Db) -> list[dict[str, Any]]:
    rows = db.execute("select * from issues where shop_id = %s order by created_at desc", [s.shop_id])
    return [issue_json(i) | {"customerId": str(i["wallet_id"])} for i in rows]


class Reply(BaseModel):
    text: Reason


@router.post("/issues/{id}/reply", status_code=204)
def reply_to_issue(id: UUID, body: Reply, s: Owner, db: Db, now: Now) -> None:
    if not db.execute(
        """update issues set reply = %s, resolved_at = %s
           where id = %s and shop_id = %s and resolved_at is null returning id""",
        [body.text, now, id, s.shop_id],
    ).fetchone():
        raise no(409, "already_closed")


def _staff_json(p: Row) -> dict[str, Any]:
    return {"id": str(p["id"]), "name": p["name"]} | ({"owner": True} if p["is_owner"] else {})


@router.get("/staff")
def staff(s: Owner, db: Db) -> list[dict[str, Any]]:
    rows = db.execute(
        "select * from staff where shop_id = %s and removed_at is null order by is_owner desc, created_at", [s.shop_id]
    )
    return [_staff_json(p) for p in rows]


class NewStaff(BaseModel):
    name: Name


@router.post("/staff")
def add_staff(body: NewStaff, s: Owner, db: Db, now: Now, settings: Config) -> dict[str, str]:
    try:
        p = db.execute(
            "insert into staff (shop_id, name, created_at) values (%s, %s, %s) returning id",
            [s.shop_id, body.name, now],
        ).fetchone()
    except UniqueViolation as e:
        raise no(409, "name_taken") from e
    return {"id": str(p["id"]), "pin": give_pin(db, settings.secret, p["id"])}


@router.post("/staff/{id}/pin")
def change_pin(id: UUID, s: Owner, db: Db, settings: Config) -> dict[str, str]:
    if not db.execute(
        "select 1 from staff where id = %s and shop_id = %s and removed_at is null", [id, s.shop_id]
    ).fetchone():
        raise no(404, "not_found")
    return {"id": str(id), "pin": give_pin(db, settings.secret, id)}


@router.delete("/staff/{id}", status_code=204)
def remove_staff(id: UUID, s: Owner, db: Db, now: Now) -> None:
    db.execute(
        """update staff set removed_at = %s, pin_mac = null, offline_check = null
           where id = %s and shop_id = %s and not is_owner""",
        [now, id, s.shop_id],
    )


@router.post("/counter/lock", status_code=204)
def lock(s: Counter, db: Db) -> None:
    """Called when the phone is first left on the counter, and each time it locks itself again."""
    if not db.execute(
        "select 1 from staff where shop_id = %s and is_owner and pin_mac is not null", [s.shop_id]
    ).fetchone():
        # Without a PIN the owner could not get back in.
        raise no(409, "owner_pin_needed")
    db.execute("update sessions set locked = true, operator_id = null where id = %s", [s.id])


@router.get("/counter/pins")
def offline_pins(s: Counter, db: Db) -> dict[str, Any]:
    """Lets the phone check staff PINs without signal. The owner's PIN always needs the server."""
    salt = db.execute("select pin_salt from shops where id = %s", [s.shop_id]).fetchone()["pin_salt"]
    rows = db.execute(
        "select * from staff where shop_id = %s and removed_at is null and offline_check is not null", [s.shop_id]
    )
    return {
        "salt": salt.hex(),
        "rounds": OFFLINE_ROUNDS,
        "staff": [_staff_json(p) | {"check": p["offline_check"]} for p in rows],
    }


class Pin(BaseModel):
    pin: Annotated[str, StringConstraints(pattern=r"^[0-9]{4}$")]


@router.post("/counter/pin")
def check_pin(body: Pin, s: Counter, db: Db, now: Now, settings: Config) -> dict[str, Any] | None:
    state = db.execute("select * from sessions where id = %s for update", [s.id]).fetchone()
    if state["pin_wait_until"] and state["pin_wait_until"] > now:
        raise no(429, "wait", seconds=-((now - state["pin_wait_until"]) // timedelta(seconds=1)))
    p = db.execute(
        "select * from staff where shop_id = %s and pin_mac = %s and removed_at is null",
        [s.shop_id, mac(settings.secret, "pin", s.shop_id, body.pin)],
    ).fetchone()
    if p:
        db.execute("update sessions set operator_id = %s, operator_at = %s where id = %s", [p["id"], now, s.id])
        if p["is_owner"]:
            # A staff PIN does not clear the count, or staff could go on guessing the owner's.
            db.execute("update sessions set pin_fails = 0 where id = %s", [s.id])
        return _staff_json(p)
    recent = state["pin_fail_at"] and state["pin_fail_at"] > now - timedelta(days=1)
    fails = (state["pin_fails"] if recent else 0) + 1
    wait = None
    if fails % PIN_TRIES == 0:
        wait = now + timedelta(seconds=PIN_WAITS[min(fails // PIN_TRIES, len(PIN_WAITS)) - 1])
    db.execute(
        "update sessions set pin_fails = %s, pin_fail_at = %s, pin_wait_until = %s where id = %s",
        [fails, now, wait, s.id],
    )
    return None


@router.post("/counter/leave", status_code=204)
def leave(s: Counter, db: Db, now: Now) -> None:
    if not db.execute(
        """update sessions set locked = false, operator_id = null
           where id = %s and operator_at > %s
             and operator_id in (select id from staff where is_owner) returning id""",
        [s.id, now - OWNER_PIN_LIFE],
    ).fetchone():
        raise no(403, "owner_pin_needed")
