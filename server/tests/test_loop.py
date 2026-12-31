from concurrent.futures import ThreadPoolExecutor

import psycopg
import pytest
from conftest import CUSTOMER, OTHER


def balance(me):
    return me.get("/wallets")[0]["balance"]


def shop_id(me):
    return me.get("/wallets")[0]["shop"]["id"]


def ask(me, points=100):
    return me.post("/redemptions", shopId=shop_id(me), points=points)


def approve(shop, r, bill):
    return shop.post(f"/shop/redemptions/{r['id']}/approve", bill=bill, by="Asha")


def test_a_bill_reaches_the_customer_once(api, shop):
    for _ in range(2):
        shop.bill(CUSTOMER, 455, id="same")
    me = api.sign_in(CUSTOMER)
    assert balance(me)["pending"] == 45
    [entry] = me.get("/entries")
    assert (entry["kind"], entry["bill"], entry["points"]) == ("earn", 455, 45)
    assert "by" not in entry and "customerId" not in entry
    [c] = shop.get("/shop/customers")
    assert (c["phone"], c["name"], c["balance"]["pending"]) == (CUSTOMER, "", 45)
    me.ok("PATCH", "/me", name=" Meena ")
    assert shop.get(f"/shop/customers/by-phone/{CUSTOMER}")["name"] == "Meena"
    assert shop.get(f"/shop/customers/by-phone/{OTHER}") is None


def test_a_late_bill_keeps_its_time_but_never_unlocks_early(api, shop):
    shop.bill(CUSTOMER, 1000, days_ago=2)
    shop.bill(CUSTOMER, 1000, days_ago=30)
    shop.bill(CUSTOMER, 1000, days_ago=-3)
    me = api.sign_in(CUSTOMER)
    assert balance(me) | {"pending": 300, "pendingDays": 5, "available": 0} == balance(me)


def test_discount_from_code_to_ledger(api, shop, me):
    r = ask(me)
    assert me.get("/redemptions/waiting") == r
    assert balance(me)["available"] == 100
    found = shop.get(f"/shop/codes/{r['code']}")
    assert found["redemption"]["id"] == r["id"] and found["customer"]["phone"] == CUSTOMER
    # 20% of ₹60 is ₹12, so 60 points go and 40 come back. The ₹48 paid earns 4.
    done = approve(shop, r, 60)
    assert (done["status"], done["applied"], done["earned"]) == ("approved", 12, 4)
    assert me.get(f"/redemptions/{r['id']}") == done
    assert me.get("/redemptions/waiting") is None
    b = balance(me)
    assert (b["available"], b["pending"]) == (140, 4)
    redeem, earn = sorted(shop.get("/shop/entries")[:2], key=lambda e: e["kind"], reverse=True)
    assert (redeem["points"], redeem["asked"], redeem["bill"]) == (60, 100, 60)
    assert (earn["points"], earn["bill"], earn["discountId"]) == (4, 48, redeem["id"])
    # Sent again because the answer was lost: same answer, nothing new. A different bill is refused.
    assert approve(shop, r, 60) == done
    assert shop.refused(f"/shop/redemptions/{r['id']}/approve", bill=61, by="Asha") == (409, "code_not_usable")
    assert len(me.get("/entries")) == 3
    assert shop.get(f"/shop/codes/{r['code']}") == {"problem": "used"}


def test_taking_back_a_discount_takes_back_what_it_earned(api, shop, me):
    approve(shop, ask(me), 500)
    redeem = next(e for e in shop.get("/shop/entries") if e["kind"] == "redeem")
    back = {"customerId": redeem["customerId"], "points": 0, "reason": "Wrong bill", "by": "Asha"}
    shop.post("/shop/corrections", **back, reverses=redeem["id"])
    b = balance(me)
    assert (b["available"], b["pending"], b["lifetime"]) == (200, 0, 200)
    lines = shop.get("/shop/entries")
    assert sorted(e["points"] for e in lines if e["kind"] == "adjust") == [-48, 100]
    for e in lines[:4]:
        assert shop.refused("/shop/corrections", **back, reverses=e["id"]) == (409, "cannot_take_back")


def test_corrections_need_a_reason_and_enough_points(api, shop, me):
    fix = {"customerId": shop.get("/shop/customers")[0]["id"], "by": "Asha"}
    assert shop.refused("/shop/corrections", **fix, points=5, reason="  ")[0] == 422
    assert shop.refused("/shop/corrections", **fix, points=-201, reason="x") == (409, "points_not_available")
    ask(me)
    assert shop.refused("/shop/corrections", **fix, points=-101, reason="x") == (409, "points_not_available")
    shop.post("/shop/corrections", **fix, points=-100, reason="x")
    assert balance(me)["available"] == 0


def test_a_code_never_uses_points_that_are_gone(api, shop, me):
    r = ask(me, 200)
    bill = next(e for e in shop.get("/shop/entries") if e["kind"] == "earn")
    shop.post("/shop/corrections", customerId=bill["customerId"], points=0, reason="x", by="Asha", reverses=bill["id"])
    assert shop.refused(f"/shop/redemptions/{r['id']}/approve", bill=5000, by="Asha") == (409, "code_not_usable")


def test_code_limits(api, shop, me):
    sid = shop_id(me)
    assert me.refused("/redemptions", shopId=sid, points=99) == (409, "points_not_available")
    assert me.refused("/redemptions", shopId=sid, points=201) == (409, "points_not_available")
    r = ask(me)
    assert me.refused("/redemptions", shopId=sid, points=100) == (409, "code_waiting")
    assert api.sign_in(OTHER).get(f"/redemptions/{r['id']}") is None
    api.wait(minutes=15)
    assert me.get(f"/redemptions/{r['id']}")["status"] == "expired"
    assert balance(me)["available"] == 200
    assert shop.get(f"/shop/codes/{r['code']}") == {"problem": "ended"}
    assert shop.refused(f"/shop/redemptions/{r['id']}/approve", bill=500, by="Asha") == (409, "code_not_usable")
    again = ask(me)
    me.post(f"/redemptions/{again['id']}/cancel")
    assert shop.get(f"/shop/codes/{again['code']}") == {"problem": "ended"}
    assert shop.get("/shop/codes/AAAAAA") == {"problem": "unknown"}


def test_two_taps_at_once_count_once(api, shop, me):
    sid = shop_id(me)
    with ThreadPoolExecutor(6) as many:
        made = list(many.map(lambda _: me.raw("POST", "/redemptions", shopId=sid, points=200), range(6)))
        assert sorted(r.status_code for r in made) == [200] + [409] * 5
        r = next(r for r in made if r.is_success).json()
        path = f"/shop/redemptions/{r['id']}/approve"
        done = list(many.map(lambda n: shop.raw("POST", path, bill=1000 + n, by="Asha"), range(6)))
    assert sorted(r.status_code for r in done) == [200] + [409] * 5
    assert balance(me)["available"] == 0


def test_a_shop_cannot_reach_another_shop(api, shop, me):
    other = api.sign_in("9000000011", "shop")
    r = ask(me)
    line = shop.get("/shop/entries")[0]
    assert other.get(f"/shop/codes/{r['code']}") == {"problem": "otherShop"}
    assert other.refused(f"/shop/redemptions/{r['id']}/approve", bill=500, by="Asha") == (409, "code_not_usable")
    fix = {"points": 5, "reason": "x", "by": "Asha"}
    assert other.refused("/shop/corrections", customerId=line["customerId"], **fix) == (409, "not_your_customer")
    assert other.get("/shop/customers") == other.get("/shop/entries") == []
    # A customer of both shops, and a line that belongs to the first one.
    other.bill(CUSTOMER, 100)
    mine = other.get("/shop/customers")[0]["id"]
    assert mine != line["customerId"]
    assert other.refused("/shop/corrections", customerId=mine, **fix, reverses=line["id"]) == (409, "cannot_take_back")
    staff = shop.get("/shop/staff")[0]["id"]
    assert other.refused(f"/shop/staff/{staff}/pin") == (404, "not_found")
    issue = me.post("/issues", shopId=line["shopId"], type="other", text="Hello")
    assert other.refused(f"/shop/issues/{issue['id']}/reply", text="Hi") == (409, "already_closed")


def test_problems_and_alerts(api, shop, me):
    assert me.get("/alerts")["unread"] is True
    me.post("/alerts/read")
    assert me.get("/alerts")["unread"] is False
    api.wait(minutes=1)
    issue = me.post("/issues", shopId=shop_id(me), type="missing", text=" One bill is missing ")
    assert issue["text"] == "One bill is missing"
    shop.post(f"/shop/issues/{issue['id']}/reply", text="Added now")
    [mine] = me.get("/issues")
    assert mine["reply"]["text"] == "Added now" and mine["resolvedAt"]
    alerts = me.get("/alerts")
    assert alerts["unread"] and [a["kind"] for a in alerts["items"]] == ["resolved", "earned"]
    # A bill saved on the counter phone before the alerts were read still counts as new.
    me.post("/alerts/read")
    api.wait(minutes=1)
    shop.bill(CUSTOMER, 8000, days_ago=1)
    alerts = me.get("/alerts")
    assert alerts["unread"] and {a["kind"] for a in alerts["items"]} == {"resolved", "earned", "tier"}
    api.wait(days=150)
    expiring = me.get("/alerts")["items"][0]
    assert (expiring["kind"], expiring["points"], expiring["days"]) == ("expiring", 1000, 22)
    assert me.refused("/issues", shopId=issue["id"], type="other", text="x") == (409, "not_your_shop")


def test_the_ledger_cannot_be_changed(api, me, database):
    for sql in ("update entries set points = 1", "delete from entries", "truncate entries cascade"):
        with psycopg.connect(database) as db, pytest.raises(psycopg.errors.RaiseException):
            db.execute(sql)
