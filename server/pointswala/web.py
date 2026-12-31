"""What every endpoint shares: the time, the database, who is asking, and how it says no."""

from collections.abc import Iterator
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Annotated, Any
from uuid import UUID

from fastapi import Depends, HTTPException, Request
from pydantic import StringConstraints

from .db import Conn
from .keys import token_hash
from .settings import Settings

SESSION_LIFE = timedelta(days=365)

Phone = Annotated[str, StringConstraints(pattern=r"^[6-9][0-9]{9}$")]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)]
Reason = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)]


def no(status: int, problem: str, **more: Any) -> HTTPException:
    """The screens choose their own words from `problem`, in Hindi or English."""
    return HTTPException(status, {"problem": problem, **more})


def ms(t: datetime) -> int:
    """Times travel as milliseconds, the way the screens keep them."""
    return round(t.timestamp() * 1000)


def _now() -> datetime:
    return datetime.now(UTC)


def _settings(request: Request) -> Settings:
    return request.app.state.settings


def _conn(request: Request) -> Iterator[Conn]:
    with request.app.state.pool.connection() as conn:
        yield conn


Now = Annotated[datetime, Depends(_now)]
Config = Annotated[Settings, Depends(_settings)]
# "function" commits before the answer goes out, so nobody is told about a change that was then lost.
Db = Annotated[Conn, Depends(_conn, scope="function")]


@dataclass(frozen=True)
class Session:
    id: UUID
    person_id: UUID
    shop_id: UUID | None
    locked: bool


def _session(request: Request, db: Db, now: Now) -> Session:
    kind, _, token = request.headers.get("authorization", "").partition(" ")
    row = (
        kind.lower() == "bearer"
        and db.execute(
            """select s.id, s.person_id, s.shop_id, s.locked, s.used_at from sessions s
           left join shops on shops.id = s.shop_id
           where token_hash = %s and used_at > %s and (s.shop_id is null or shops.active)""",
            [token_hash(token), now - SESSION_LIFE],
        ).fetchone()
    )
    if not row:
        raise no(401, "signed_out")
    if row["used_at"] < now - timedelta(days=1):
        db.execute("update sessions set used_at = %s where id = %s", [now, row["id"]])
    return Session(row["id"], row["person_id"], row["shop_id"], row["locked"])


SignedIn = Annotated[Session, Depends(_session, scope="function")]


def _customer(s: SignedIn) -> Session:
    if s.shop_id:
        raise no(403, "not_a_customer")
    return s


def _counter(s: SignedIn) -> Session:
    if not s.shop_id:
        raise no(403, "not_a_shop")
    return s


def _owner(s: Annotated[Session, Depends(_counter)]) -> Session:
    if s.locked:
        raise no(403, "counter_locked")
    return s


Customer = Annotated[Session, Depends(_customer)]
# A shop's phone, also while staff use it.
Counter = Annotated[Session, Depends(_counter)]
# A shop's phone in the owner's hands.
Owner = Annotated[Session, Depends(_owner)]
