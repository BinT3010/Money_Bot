"""Access-key verification for the shared demo."""

import hashlib
import hmac
from pathlib import Path
import re

HEADER = "X-MoneyBot-Demo-Key"
HASH_FILE_ENV = "MONEYBOT_RECEIPT_ACCESS_HASH_FILE"
DENIED = "Mã demo thiếu hoặc đã hết hiệu lực. Hãy mở tệp cấu hình mới."


def read_hash(path):
    with Path(path).open(encoding="ascii") as source:
        digest = source.read(128).strip()
    if not re.fullmatch(r"[0-9a-f]{64}", digest):
        raise ValueError("Invalid demo access key hash.")
    return digest


def matches(key, expected):
    return 0 < len(key) <= 128 and hmac.compare_digest(hashlib.sha256(key.encode()).hexdigest(), expected)
