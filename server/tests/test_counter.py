import hashlib

from conftest import CUSTOMER, OTHER


def wrong_pin(*pins):
    return next(p for p in ("0000", "1111", "2222", "3333") if p not in pins)


def set_up(shop):
    owner = shop.get("/shop/staff")[0]
    assert owner["owner"] is True
    owner_pin = shop.post(f"/shop/staff/{owner['id']}/pin")["pin"]
    ravi = shop.post("/shop/staff", name="Ravi")
    shop.post("/shop/counter/lock")
    return owner_pin, ravi


def test_the_owner_needs_a_pin_first(shop):
    assert shop.refused("/shop/counter/lock") == (409, "owner_pin_needed")


def test_staff_can_only_add_bills_and_give_discounts(api, shop, me):
    owner_pin, ravi = set_up(shop)
    assert shop.post("/shop/counter/pin", pin=ravi["pin"]) == {"id": ravi["id"], "name": "Ravi"}
    shop.bill(OTHER, 300, by="Ravi")
    sid = me.get("/wallets")[0]["shop"]["id"]
    r = me.post("/redemptions", shopId=sid, points=100)
    shop.get(f"/shop/codes/{r['code']}")
    shop.post(f"/shop/redemptions/{r['id']}/approve", bill=500, by="Ravi")
    # Only the last few minutes, so the screen can warn about the same bill twice.
    assert len(shop.get("/shop/entries")) == 3
    api.wait(minutes=11)
    assert shop.get("/shop/entries") == []

    for method, path, body in [
        ("GET", "/shop/issues", {}),
        ("GET", "/shop/staff", {}),
        ("POST", "/shop/staff", {"name": "Friend"}),
        ("POST", f"/shop/staff/{ravi['id']}/pin", {}),
        ("DELETE", f"/shop/staff/{ravi['id']}", {}),
        ("POST", "/shop/corrections", {"customerId": sid, "points": 5, "reason": "x", "by": "Ravi"}),
        ("POST", f"/shop/issues/{sid}/reply", {"text": "x"}),
        ("POST", "/logout", {}),
    ]:
        assert shop.refused(path, method, **body) == (403, "counter_locked"), path
    assert shop.refused("/shop/counter/leave") == (403, "owner_pin_needed")

    assert shop.post("/shop/counter/pin", pin=owner_pin)["owner"] is True
    shop.post("/shop/counter/lock")
    assert shop.refused("/shop/counter/leave") == (403, "owner_pin_needed")
    shop.post("/shop/counter/pin", pin=owner_pin)
    shop.post("/shop/counter/leave")
    assert len(shop.get("/shop/staff")) == 2


def test_wrong_pins_wait_longer_each_time(api, shop):
    owner_pin, ravi = set_up(shop)
    bad = wrong_pin(owner_pin, ravi["pin"])
    for seconds in (30, 30, 300, 3600, 3600):
        for _ in range(5):
            assert shop.post("/shop/counter/pin", pin=bad) is None
        r = shop.raw("POST", "/shop/counter/pin", pin=ravi["pin"])
        assert (r.status_code, r.json()) == (429, {"problem": "wait", "seconds": seconds})
        api.wait(seconds=seconds)
        # A staff PIN works again, but does not clear the count.
        assert shop.post("/shop/counter/pin", pin=ravi["pin"])["name"] == "Ravi"


def test_pins_change_and_end(api, shop):
    _, ravi = set_up(shop)
    fresh = api.sign_in("9000000010", "shop")
    assert fresh.refused("/shop/staff", name="ravi") == (409, "name_taken")
    new = fresh.post(f"/shop/staff/{ravi['id']}/pin")["pin"]
    assert fresh.post("/shop/counter/pin", pin=new)["name"] == "Ravi"
    fresh.ok("DELETE", f"/shop/staff/{ravi['id']}")
    assert fresh.post("/shop/counter/pin", pin=new) is None
    owner = fresh.get("/shop/staff")[0]["id"]
    fresh.ok("DELETE", f"/shop/staff/{owner}")
    assert [p["name"] for p in fresh.get("/shop/staff")] == ["Asha"]
    assert fresh.post("/shop/staff", name="Ravi")["pin"]


def test_the_phone_can_check_staff_pins_without_signal_but_not_the_owners(shop):
    _, ravi = set_up(shop)
    pins = shop.get("/shop/counter/pins")
    [entry] = pins["staff"]
    check = hashlib.pbkdf2_hmac("sha256", ravi["pin"].encode(), bytes.fromhex(pins["salt"]), pins["rounds"]).hex()
    assert entry == {"id": ravi["id"], "name": "Ravi", "check": check}


def test_staff_see_only_the_latest_customers(api, shop):
    for n in range(8):
        shop.bill(f"98000000{n:02}", 100)
        api.wait(seconds=1)
    set_up(shop)
    assert [c["phone"][-1] for c in shop.get("/shop/customers")] == list("765432")
    assert shop.get("/shop/customers/by-phone/9800000000")["balance"]["pending"] == 10
    assert CUSTOMER not in str(shop.get("/shop/customers"))
