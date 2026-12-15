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
    parser.add_argument("--tls-cert", type=Path, help="PEM server certificate")
    parser.add_argument("--tls-key", type=Path, help="PEM server private key")
    args = parser.parse_args()
    if (args.tls_cert is None) != (args.tls_key is None):
        parser.error("--tls-cert and --tls-key must be provided together")

    data = args.data_dir.expanduser().resolve()
    data.mkdir(mode=0o700, parents=True, exist_ok=True)
    os.environ["MONEYBOT_DATA"] = str(data)
    uvicorn.run("moneybot.app:app", app_dir=str(BACKEND), host=args.host, port=args.port,
                ssl_certfile=str(args.tls_cert) if args.tls_cert else None,
                ssl_keyfile=str(args.tls_key) if args.tls_key else None)


if __name__ == "__main__":
    main()
