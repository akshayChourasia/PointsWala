# PointsWala server

The API behind the PointsWala screens, in Python with FastAPI and Postgres. It is not live anywhere yet.

## Run it on your computer

You need [uv](https://docs.astral.sh/uv/) and Postgres.

```
cd server
export POINTSWALA_ENV=dev DATABASE_URL=postgresql://localhost/pointswala
uv run python -m pointswala migrate
uv run python -m pointswala add-shop
uv run uvicorn --factory pointswala.app:create_app --port 8000
```

In `dev`, login codes are printed in this window and the list of endpoints is at `/docs`.

Tests need a Postgres user that can create databases. Set `TEST_DATABASE_SERVER` if it is not `postgresql://pw:pw@localhost:5432`, then run `uv run pytest`.

## Settings

| Name | What it is |
| --- | --- |
| `DATABASE_URL` | The Postgres address |
| `POINTSWALA_SECRET` | At least 32 random characters. Changing it makes all PINs stop working |
| `POINTSWALA_ORIGINS` | Where the screens run, separated by commas. The Android and iPhone apps are allowed by default |
| `POINTSWALA_ENV` | `dev` on your own computer only. Leave it out on a live server |

Behind a hosting company's proxy, start uvicorn with `--proxy-headers` and that proxy's address in `--forwarded-allow-ips`, or the limit on login codes counts everyone as one visitor.

## How it keeps points right

- **Same rules on both sides.** `pointswala/rules.py` and `src/domain/rules.ts` are both tested against `tests/rules_cases.json`. Change a rule in both, then write the file again.
- **The ledger is final.** Balances and alerts are worked out from it, and Postgres itself refuses to change or delete a line.
- **A bill sent twice counts once.** The phone gives each bill an id.
- **Late bills keep their time**, up to 7 days back. Any other time becomes the time of arrival, so a wrong clock cannot unlock points early.
- **Points cannot be used twice.** Discounts and corrections lock the customer's wallet at that shop first.

## Who can do what

- A login code has 4 digits, lasts 10 minutes and allows 3 tries. A number can get 8 codes a day until one is used.
- A sign-in belongs to a customer or to one shop, and ends after a year without use.
- In counter mode, the server takes only bills and discounts from that phone. The owner's PIN ends it.
- Wrong PINs make the phone wait: 30 seconds after 5, up to an hour after 20 in a day.
- Without signal, the phone checks staff PINs itself. Someone with the phone and technical skill could work those PINs out, so the owner's PIN is never sent to it and always needs signal.

## Not built yet

- Sending login codes. `pointswala/sms.py` is the one place to add a provider. Until then a live server refuses to send any.
- A page for adding shops. `add-shop` does it for now.
- Rules that differ by shop, account deletion, and SMS or WhatsApp after a purchase.
- An owner who forgets their PIN needs a second phone: sign in there and tap "New PIN".
