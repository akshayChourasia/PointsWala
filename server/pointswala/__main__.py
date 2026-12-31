"""python -m pointswala migrate | add-shop"""

import os
import re
import sys

from .db import make_pool, migrate
from .shops import CATEGORIES, add_shop


def ask(question: str, ok: str = r".+") -> str:
    while True:
        answer = input(f"{question}: ").strip()
        if re.fullmatch(ok, answer):
            return answer
        print("Please try again.")


def main() -> None:
    url = os.environ["DATABASE_URL"]
    match sys.argv[1:]:
        case ["migrate"]:
            print("\n".join(migrate(url)) or "Nothing new to run")
        case ["add-shop"]:
            answers = {
                "name": ask("Shop name"),
                "area": ask("Street or market"),
                "walk_minutes": int(ask("Minutes on foot from the middle of the market", r"\d{1,2}")),
                "category": ask(f"Kind ({', '.join(CATEGORIES)})", "|".join(CATEGORIES)),
                "owner": ask("Owner's name", r".{1,40}"),
                "phone": ask("Owner's 10-digit mobile number", r"[6-9]\d{9}"),
            }
            with make_pool(url) as pool, pool.connection() as db:
                add_shop(db, **answers)
            print("Added. The owner can sign in with that number.")
        case _:
            sys.exit(__doc__)


main()
