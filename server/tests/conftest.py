import os
from datetime import UTC, datetime, timedelta

import psycopg
import pytest
from fastapi.testclient import TestClient

from pointswala import login, web
from pointswala.app import create_app
from pointswala.db import make_pool, migrate
from pointswala.settings import Settings
from pointswala.shops import add_shop

SERVER = os.environ.get("TEST_DATABASE_SERVER", "postgresql://pw:pw@localhost:5432")
SHOPKEEPER, CUSTOMER, OTHER = "9000000010", "9000000001", "9000000002"


class Api:
    """Signs in and sends requests, with a clock that the test moves."""

    def __init__(self, client: TestClient, sent: dict[str, str]):
        self.client, self.sent = client, sent
        self.now = datetime(2026, 12, 31, 6, tzinfo=UTC)
        self.bills = 0

    def wait(self, **time):
        self.now += timedelta(**time)

    def sign_in(self, phone, side="customer"):
        assert self.client.post("/v1/login/code", json={"phone": phone}).status_code == 204
        r = self.client.post("/v1/login/verify", json={"phone": phone, "code": self.sent[phone], "side": side})
        assert r.status_code == 200, r.text
        self.wait(seconds=31)
        return Caller(self, r.json()["token"])


class Caller:
    def __init__(self, api: Api, token: str):
        self.api, self.headers = api, {"Authorization": f"Bearer {token}"}

    def raw(self, method, path, **body):
        return self.api.client.request(method, f"/v1{path}", headers=self.headers, json=body or None)

    def ok(self, method, path, **body):
        r = self.raw(method, path, **body)
        assert r.is_success, r.text
        return r.json() if r.content else None

    def get(self, path):
        return self.ok("GET", path)

    def post(self, path, **body):
        return self.ok("POST", path, **body)

    def refused(self, path, method="POST", **body):
        r = self.raw(method, path, **body)
        assert r.is_client_error, r.text
        return r.status_code, r.json().get("problem")

    def bill(self, phone, rupees, days_ago=0.0, **more):
        self.api.bills += 1
        at = int((self.api.now - timedelta(days=days_ago)).timestamp() * 1000)
        self.post(
            "/shop/bills", **{"id": f"b{self.api.bills}", "phone": phone, "bill": rupees, "at": at, "by": "Asha"} | more
        )


@pytest.fixture(scope="session")
def database():
    name = f"pointswala_test_{os.getpid()}"
    with psycopg.connect(f"{SERVER}/postgres", autocommit=True) as admin:
        admin.execute(f"create database {name}")
        assert migrate(f"{SERVER}/{name}") == ["001_start.sql"]
        assert migrate(f"{SERVER}/{name}") == []
        yield f"{SERVER}/{name}"
        admin.execute(f"drop database {name} with (force)")


@pytest.fixture
def api(database, monkeypatch):
    with psycopg.connect(database) as db:
        # The only way to empty a ledger that refuses to be emptied.
        db.execute("set session_replication_role = replica")
        db.execute("truncate people, shops, staff, wallets, sessions, entries, redemptions, issues, login_codes")
    sent = {}
    monkeypatch.setattr(login, "send_login_code", lambda settings, phone, code: sent.update({phone: code}))
    app = create_app(Settings(database, b"test", dev=False, origins=["https://localhost"]))
    with make_pool(database) as pool, pool.connection() as db:
        for name, phone in (("Test Kirana", SHOPKEEPER), ("Test Cafe", "9000000011")):
            add_shop(db, name=name, area="Test Road", walk_minutes=2, category="grocery", owner="Asha", phone=phone)
    with TestClient(app) as client:
        api = Api(client, sent)
        app.dependency_overrides[web._now] = lambda: api.now
        yield api


@pytest.fixture
def shop(api):
    return api.sign_in(SHOPKEEPER, "shop")


@pytest.fixture
def me(api, shop):
    """A customer with 200 usable points at the test shop."""
    shop.bill(CUSTOMER, 2000)
    api.wait(days=8)
    return api.sign_in(CUSTOMER)
