"""Provision an account in the demo database without issuing a session token."""

import argparse
import getpass
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from moneybot.auth import Auth


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("email")
    parser.add_argument("--data-dir", type=Path, default=Path.home() / ".moneybot-demo")
    parser.add_argument("--password-stdin", action="store_true", help="Read the password from standard input.")
    args = parser.parse_args()

    password = sys.stdin.readline(130).rstrip("\n") if args.password_stdin else getpass.getpass("Account password: ")
    os.umask(0o077)
    data = args.data_dir.expanduser()
    if not data.is_dir():
        parser.error("The demo database directory does not exist.")
    try:
        _, email = Auth(data / "accounts.sqlite3").create_user(args.email, password)
    except ValueError as error:
        parser.error(str(error))
    print(f"Created account for {email}.")


if __name__ == "__main__":
    main()
