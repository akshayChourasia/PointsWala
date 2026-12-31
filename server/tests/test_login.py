from conftest import CUSTOMER, SHOPKEEPER


def ask(api, phone=CUSTOMER):
    return api.client.post("/v1/login/code", json={"phone": phone})


def enter(api, code, phone=CUSTOMER, side="customer"):
    r = api.client.post("/v1/login/verify", json={"phone": phone, "code": code, "side": side})
    return r.json().get("problem", "in")


def wrong(api, phone=CUSTOMER):
    return f"{(int(api.sent[phone]) + 1) % 10_000:04}"


def test_a_code_works_once(api):
    ask(api)
    assert enter(api, wrong(api)) == "wrong_code"
    assert enter(api, api.sent[CUSTOMER]) == "in"
    assert enter(api, api.sent[CUSTOMER]) == "code_ended"


def test_three_wrong_tries_end_a_code(api):
    ask(api)
    for _ in range(3):
        assert enter(api, wrong(api)) == "wrong_code"
    assert enter(api, api.sent[CUSTOMER]) == "code_ended"


def test_a_code_ends_after_ten_minutes_and_a_newer_one_replaces_it(api):
    ask(api)
    api.wait(minutes=11)
    assert enter(api, api.sent[CUSTOMER]) == "code_ended"
    ask(api)
    old = api.sent[CUSTOMER]
    api.wait(seconds=31)
    ask(api)
    if api.sent[CUSTOMER] != old:
        assert enter(api, old) == "wrong_code"


def test_codes_for_one_number_are_limited(api):
    assert ask(api).status_code == 204
    assert ask(api).json() == {"problem": "wait"}
    for _ in range(7):
        api.wait(seconds=31)
        assert ask(api).status_code == 204
    api.wait(seconds=31)
    assert ask(api).json() == {"problem": "too_many"}
    assert ask(api, "9000000002").status_code == 204


def test_only_a_shop_owner_gets_the_shop_side(api):
    ask(api)
    assert enter(api, api.sent[CUSTOMER], side="shop") == "no_shop"
    assert enter(api, api.sent[CUSTOMER]) == "in"
    ask(api, SHOPKEEPER)
    assert enter(api, api.sent[SHOPKEEPER], SHOPKEEPER, "shop") == "in"


def test_each_side_needs_its_own_session(api, shop):
    me = api.sign_in(CUSTOMER)
    assert me.refused("/shop/customers", "GET") == (403, "not_a_shop")
    assert shop.refused("/wallets", "GET") == (403, "not_a_customer")
    me.post("/logout")
    assert me.refused("/wallets", "GET") == (401, "signed_out")
    assert api.client.get("/v1/wallets").status_code == 401
    assert len(api.client.get("/v1/shops").json()) == 2


def test_a_session_lasts_while_it_is_used(api):
    me = api.sign_in(CUSTOMER)
    for _ in range(3):
        api.wait(days=200)
        me.get("/wallets")
    api.wait(days=366)
    assert me.refused("/wallets", "GET") == (401, "signed_out")


def test_real_codes_need_a_provider(api, monkeypatch):
    from pointswala import login, sms

    monkeypatch.setattr(login, "send_login_code", sms.send_login_code)
    assert ask(api).status_code == 503
