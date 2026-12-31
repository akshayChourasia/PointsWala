"""The database connection, and the numbered SQL files that build the tables."""

from pathlib import Path

import psycopg
from psycopg.rows import DictRow, dict_row
from psycopg_pool import ConnectionPool

Conn = psycopg.Connection[DictRow]

MIGRATIONS = Path(__file__).parent / "migrations"


def make_pool(url: str) -> ConnectionPool[Conn]:
    return ConnectionPool(url, min_size=1, max_size=10, kwargs={"row_factory": dict_row}, open=False)


def migrate(url: str) -> list[str]:
    """Runs the files that this database has not seen yet, all or none, and returns their names."""
    with psycopg.connect(url) as conn:
        conn.execute("select pg_advisory_xact_lock(7405)")
        conn.execute("create table if not exists migrations (name text primary key, ran_at timestamptz default now())")
        done = {name for (name,) in conn.execute("select name from migrations")}
        new = [f for f in sorted(MIGRATIONS.glob("*.sql")) if f.name not in done]
        for f in new:
            conn.execute(f.read_text())
            conn.execute("insert into migrations (name) values (%s)", [f.name])
        return [f.name for f in new]
