"""Run the local demo API with its own persistent data directory."""

import argparse
import os
from pathlib import Path

import uvicorn

BACKEND = Path(__file__).resolve().parents[1] / "backend"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", default="127.0.0.1", help="IP address for the demo API")
    parser.add_argument("--port", type=int, default=8080)
    parser.add_argument("--data-dir", type=Path, default=Path.home() / ".moneybot-demo")
    args = parser.parse_args()

    data = args.data_dir.expanduser().resolve()
    data.mkdir(mode=0o700, parents=True, exist_ok=True)
    os.environ["MONEYBOT_DATA"] = str(data)
    uvicorn.run("moneybot.app:app", app_dir=str(BACKEND), host=args.host, port=args.port)


if __name__ == "__main__":
    main()
