"""Shops as the screens show them, and adding one."""

import secrets
from typing import Any
from uuid import UUID

from .db import Conn
from .keys import mac, new_pin, offline_check

CATEGORIES = ("grocery", "cafe", "pharmacy", "salon", "sweets", "general")
TINTS = ("indigo", "pink", "green", "coral", "amber", "teal")


def shop_json(s: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(s["id"]),
        "name": s["name"],
        "initials": s["initials"],
        "area": s["area"],
        "walkMinutes": s["walk_minutes"],
        "category": s["category"],
        "tint": s["tint"],
    }


def give_pin(db: Conn, secret: bytes, staff_id: UUID) -> str:
    """Sets a new PIN that nobody else at the shop has, and returns it to be shown once."""
    s = db.execute(
        "select shop_id, is_owner, pin_salt from staff join shops on shops.id = shop_id where staff.id = %s for update",
        [staff_id],
    ).fetchone()
    while True:
        pin = new_pin()
        code = mac(secret, "pin", s["shop_id"], pin)
        if not db.execute(
            "select 1 from staff where shop_id = %s and pin_mac = %s and removed_at is null", [s["shop_id"], code]
        ).fetchone():
            break
    db.execute(
        "update staff set pin_mac = %s, offline_check = %s where id = %s",
        [code, None if s["is_owner"] else offline_check(pin, s["pin_salt"]), staff_id],
    )
    return pin


def add_shop(
    db: Conn, *, name: str, area: str, walk_minutes: int, category: str, owner: str, phone: str
) -> dict[str, Any]:
    person = db.execute(
        """insert into people (phone, name) values (%s, %s)
           on conflict (phone) do update set phone = excluded.phone returning id""",
        [phone, owner],
    ).fetchone()
    words = name.split()
    initials = (words[0][0] + words[1][0] if len(words) > 1 else name[:2]).upper()
    count = db.execute("select count(*) as n from shops").fetchone()["n"]
    tint, salt = TINTS[count % len(TINTS)], secrets.token_bytes(16)
    shop = db.execute(
        """insert into shops (owner_id, name, initials, area, walk_minutes, category, tint, pin_salt)
           values (%s, %s, %s, %s, %s, %s, %s, %s) returning *""",
        [
            person["id"],
            name,
            initials,
            area,
            walk_minutes,
            category,
            tint,
            salt,
        ],
    ).fetchone()
    db.execute("insert into staff (shop_id, name, is_owner) values (%s, %s, true)", [shop["id"], owner])
    return shop
