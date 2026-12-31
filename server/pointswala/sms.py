"""Sends login codes. No SMS or WhatsApp provider is chosen yet, so only development works."""

from .settings import Settings
from .web import no


def send_login_code(settings: Settings, phone: str, code: str) -> None:
    if not settings.dev:
        raise no(503, "codes_not_set_up")
    print(f"Login code for {phone}: {code}", flush=True)
