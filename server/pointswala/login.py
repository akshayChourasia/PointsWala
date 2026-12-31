"""Phone number, then the code sent to it. Customers and shops sign in the same way."""

import hmac
from datetime import timedelta
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Request
from pydantic import BaseModel, StringConstraints

from .keys import login_code, mac, new_token, token_hash
from .shops import shop_json
from .sms import send_login_code
from .web import Config, Db, Now, Phone, SignedIn, no

CODE_LIFE = timedelta(minutes=10)
RESEND_AFTER = timedelta(seconds=30)
# Four digits are easy to guess, so guesses are few: at most 24 a day for a number.
TRIES = 3
CODES_PER_DAY = 8
# Many homes and phones in India share one address, so this only stops a flood.
CODES_PER_ADDRESS = 60

router = APIRouter(prefix="/v1")


class CodeRequest(BaseModel):
    phone: Phone


class Verify(CodeRequest):
    code: Annotated[str, StringConstraints(pattern=r"^[0-9]{4}$")]
    side: Literal["customer", "shop"]


@router.post("/login/code", status_code=204)
def request_code(body: CodeRequest, request: Request, db: Db, now: Now, settings: Config) -> None:
    ip = request.client.host if request.client else ""
    db.execute("select pg_advisory_xact_lock(hashtextextended(%s, 0))", [body.phone])
    db.execute("delete from login_codes where created_at < %s", [now - timedelta(days=2)])
    sent = db.execute(
        """select max(created_at) as latest, count(*) filter (where created_at > %s) as today
           from login_codes where phone = %s and used_at is null""",
        [now - timedelta(days=1), body.phone],
    ).fetchone()
    from_here = db.execute(
        "select count(*) as n from login_codes where ip = %s and created_at > %s", [ip, now - timedelta(hours=1)]
    ).fetchone()
    if sent["latest"] and sent["latest"] > now - RESEND_AFTER:
        raise no(429, "wait")
    if sent["today"] >= CODES_PER_DAY or from_here["n"] >= CODES_PER_ADDRESS:
        raise no(429, "too_many")
    code = login_code()
    db.execute(
        "insert into login_codes (phone, code_mac, ip, created_at) values (%s, %s, %s, %s)",
        [body.phone, mac(settings.secret, "login", body.phone, code), ip, now],
    )
    send_login_code(settings, body.phone, code)


@router.post("/login/verify")
def verify(body: Verify, db: Db, now: Now, settings: Config) -> dict[str, Any]:
    # Counted and saved before the code is compared, so tries sent all at once are counted too.
    row = db.execute(
        """update login_codes set tries = tries + 1
           where id = (select id from login_codes where phone = %s order by created_at desc limit 1)
             and used_at is null and tries < %s and created_at > %s
           returning id, code_mac""",
        [body.phone, TRIES, now - CODE_LIFE],
    ).fetchone()
    db.commit()
    if not row:
        raise no(400, "code_ended")
    if not hmac.compare_digest(row["code_mac"], mac(settings.secret, "login", body.phone, body.code)):
        raise no(400, "wrong_code")

    shop = None
    if body.side == "shop":
        shop = db.execute(
            "select s.* from shops s join people p on p.id = s.owner_id where p.phone = %s and s.active", [body.phone]
        ).fetchone()
        if not shop:
            # The code stays good, so the same person can go on as a customer.
            raise no(404, "no_shop")
    if not db.execute(
        "update login_codes set used_at = %s where id = %s and used_at is null returning id", [now, row["id"]]
    ).fetchone():
        raise no(400, "code_ended")
    # The number's owner is here, so earlier unused codes no longer count against it.
    db.execute("delete from login_codes where phone = %s and used_at is null", [body.phone])
    person = db.execute(
        """insert into people (phone) values (%s)
           on conflict (phone) do update set phone = excluded.phone returning id, name""",
        [body.phone],
    ).fetchone()
    name = person["name"]
    if shop:
        name = db.execute("select name from staff where shop_id = %s and is_owner", [shop["id"]]).fetchone()["name"]
    token = new_token()
    db.execute(
        "insert into sessions (token_hash, person_id, shop_id, created_at, used_at) values (%s, %s, %s, %s, %s)",
        [token_hash(token), person["id"], shop and shop["id"], now, now],
    )
    return {"token": token, "name": name, "shop": shop and shop_json(shop)}


@router.post("/logout", status_code=204)
def logout(s: SignedIn, db: Db, now: Now) -> None:
    if s.locked:
        raise no(403, "counter_locked")
    # The row stays because ledger lines point to it.
    db.execute("update sessions set used_at = to_timestamp(0) where id = %s", [s.id])
