"""Start the web and Android demo with isolated synthetic data."""

import argparse
import json
import os
from pathlib import Path
import secrets
import sys
import tempfile

import uvicorn

BUNDLE = Path(__file__).resolve().parent
BACKEND = BUNDLE.parent / "MONEY_BOT" / "backend"
TABLES = {
    "expenses": ("id", "date", "amount_vnd", "description", "category_id", "merchant"),
    "budgets": ("month", "total", "limits", "threshold"),
    "bills": ("id", "name", "amount_vnd", "due_day", "start_month", "end_month"),
    "paid_periods": ("period_id",),
    "payments": ("period_id", "expense_id", "paid_on"),
}


def provision(state):
    from moneybot.auth import Auth
    from moneybot.finance import FinanceStore

    login_file = "demo-login.json"
    if state.exists():
        if not ((state / login_file).is_file() and (state / "accounts.sqlite3").is_file()):
            raise SystemExit(f"Demo state is incomplete at {state}. Choose a new --data-dir.")
        return state / login_file

    state.parent.mkdir(parents=True, exist_ok=True)
    fixtures = json.loads((BUNDLE / "fixtures/finance.json").read_text(encoding="utf-8"))
    with tempfile.TemporaryDirectory(dir=state.parent, prefix=".moneybot-seed-") as temporary:
        staging = Path(temporary) / "state"
        staging.mkdir(mode=0o700)
        auth = Auth(staging / "accounts.sqlite3")
        logins = []
        for account in fixtures["accounts"]:
            password = secrets.token_urlsafe(18) + "A1"
            uid, email = auth.create_user(account["email"], password)
            logins.append({"email": email, "password": password})
            store = FinanceStore(staging / f"{uid}.sqlite3")
            with store.atomic() as database:
                for table, columns in TABLES.items():
                    names = ", ".join(columns)
                    slots = ", ".join("?" for column in columns)
                    rows = account["data"][table]
                    database.executemany(
                        f"INSERT INTO {table} ({names}) VALUES ({slots})",
                        [tuple(row[column] for column in columns) for row in rows],
                    )

        fd = os.open(staging / login_file, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as output:
            json.dump(logins, output, indent=2)
            output.write("\n")
        staging.rename(state)
    return state / login_file


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-dir", type=Path, default=BUNDLE / ".demo-state")
    parser.add_argument("--port", type=int, default=8080)
    args = parser.parse_args()

    sys.path.insert(0, str(BACKEND))
    state = args.data_dir.expanduser().resolve()
    login_file = provision(state)
    os.environ["MONEYBOT_DATA"] = str(state)
    os.environ["MONEYBOT_SIGN_IN_ONLY"] = "1"
    print(f"Web: http://127.0.0.1:{args.port}/web/")
    print(f"Generated demo logins: {login_file}", flush=True)
    uvicorn.run("moneybot.app:app", host="127.0.0.1", port=args.port)


if __name__ == "__main__":
    main()
