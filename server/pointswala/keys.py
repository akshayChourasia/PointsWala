"""Tokens, login codes and PINs. None of them is ever stored as it is."""

import hashlib
import hmac
import secrets

OFFLINE_ROUNDS = 200_000
CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def new_token() -> str:
    return secrets.token_urlsafe(32)


def token_hash(token: str) -> bytes:
    return hashlib.sha256(token.encode()).digest()


def mac(secret: bytes, *parts: object) -> bytes:
    return hmac.digest(secret, "|".join(map(str, parts)).encode(), "sha256")


def login_code() -> str:
    return f"{secrets.randbelow(10_000):04}"


def discount_code() -> str:
    return "".join(secrets.choice(CODE_LETTERS) for _ in range(6))


def new_pin() -> str:
    while True:
        pin = login_code()
        # 1111 and 1234 are the first things anyone tries.
        if len(set(pin)) > 1 and pin not in "0123456789":
            return pin


def offline_check(pin: str, salt: bytes) -> str:
    """Slow on purpose. It can still be guessed by someone with the phone and time, so never make it for the owner."""
    return hashlib.pbkdf2_hmac("sha256", pin.encode(), salt, OFFLINE_ROUNDS).hex()
