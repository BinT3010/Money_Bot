import hashlib
import json
from http.server import BaseHTTPRequestHandler, HTTPServer
from threading import Thread

import pytest
from fastapi.testclient import TestClient

from moneybot.app import create_app
from moneybot.llm import ChatCompletions, configured_chat_settings
from moneybot.receipt_ai import suggest_items


@pytest.fixture
def fake_gateway():
    requests = []
    replies = []

    class Handler(BaseHTTPRequestHandler):
        def do_POST(self):
            size = int(self.headers["Content-Length"])
            requests.append((self.path, self.headers.get("Authorization"), self.headers.get("User-Agent"),
                             json.loads(self.rfile.read(size))))
            status, reply = replies.pop(0)
            self.send_response(status)
            if status == 302:
                self.send_header("Location", "/different-endpoint")
            self.end_headers()
            self.wfile.write(json.dumps(reply).encode())

        def do_GET(self):
            requests.append((self.path, self.headers.get("Authorization"), self.headers.get("User-Agent"), None))
            self.send_error(500)

        def log_message(self, *_):
            pass

    with HTTPServer(("127.0.0.1", 0), Handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}/v1/chat/completions", requests, replies
        finally:
            server.shutdown()
            thread.join()


def _completion(content):
    return {"choices": [{"message": {"content": json.dumps(content)}}]}


def test_receipt_suggestions_load_key_from_file(tmp_path, monkeypatch, fake_gateway):
    url, requests, replies = fake_gateway
    key_file = tmp_path / "llm-key"
    key_file.write_text("mock-gateway-key-only\n", encoding="ascii")
    monkeypatch.setenv("MONEY_CHAT_AI_URL", url)
    monkeypatch.setenv("MONEY_CHAT_AI_MODEL", "mock-school-model")
    monkeypatch.setenv("MONEY_CHAT_AI_KEY_FILE", str(key_file))
    monkeypatch.setenv("MONEY_CHAT_AI_KEY", "unused-env-value")

    items = [
        {"name": "BÁNH MÌ", "source_lines": [2], "amount_text": "25.000", "category_id": "food"},
        {"name": "NƯỚC RỬA CHÉN", "source_lines": [3, 4], "amount_text": "41.500", "category_id": "shopping"},
    ]
    model_items = [items[0], {**items[1], "amount_text": "41.500 đ"}]
    replies.append((200, _completion({"items": model_items})))
    result = suggest_items("HÓA ĐƠN\nBÁNH MÌ 25.000\nNƯỚC RỬA CHÉN\n41.500 đ\nTỔNG CỘNG 66.500",
                           ChatCompletions(*configured_chat_settings()))
    assert result == {"items": items}
    [(path, auth, user_agent, payload)] = requests
    assert path == "/v1/chat/completions"
    assert auth == "Bearer mock-gateway-key-only"
    assert user_agent == "MoneyBot/2.0.0"
    assert payload["model"] == "mock-school-model"
    assert "mock-gateway-key-only" not in json.dumps(payload)


def test_llm_declines_redirect_and_suppresses_provider_error_content(fake_gateway):
    url, requests, replies = fake_gateway
    client = ChatCompletions(url, "mock-school-model", "mock-gateway-key-only")
    replies.append((302, {}))
    with pytest.raises(ValueError, match="redirected"):
        client.complete_json("Return JSON", "Synthetic input")
    assert [request[0] for request in requests] == ["/v1/chat/completions"]
    replies.append((401, {"error": "mock-gateway-key-only"}))
    with pytest.raises(ValueError, match=r"^The LLM endpoint returned HTTP 401\.$"):
        client.complete_json("Return JSON", "Synthetic input")


def test_llm_accepts_json_in_an_outer_markdown_fence(fake_gateway):
    url, _, replies = fake_gateway
    client = ChatCompletions(url, "mock-school-model", "")
    reply = _completion({"items": []})
    reply["choices"][0]["message"]["content"] = '```json\n{"items": []}\n```'
    replies.append((200, reply))
    assert client.complete_json("Return JSON", "Synthetic input") == {"items": []}


@pytest.mark.parametrize("key_missing", [True, False])
def test_invalid_ai_configuration_returns_service_unavailable(tmp_path, monkeypatch, key_missing):
    monkeypatch.setenv("MONEY_CHAT_AI_MODEL", "mock-school-model")
    monkeypatch.setenv("MONEY_CHAT_AI_URL", "https://school.example/api" if key_missing else "ftp://school.example")
    if key_missing:
        monkeypatch.setenv("MONEY_CHAT_AI_KEY_FILE", str(tmp_path / "missing"))
    client = TestClient(create_app(tmp_path / "data"))
    auth = client.post("/api/auth/register", json={"email": "receipt@example.test", "password": "example123"})
    headers = {"Authorization": "Bearer " + auth.json()["token"]}
    response = client.post("/api/receipt/items", headers=headers, json={"text": "BÁNH MÌ 25.000"})
    assert response.status_code == 503
    assert str(tmp_path) not in response.text


@pytest.mark.parametrize("item", [
    {"name": "BÁNH MÌ", "source_lines": [1], "amount_text": "35.000", "category_id": "food"},
    {"name": "TAM TINH", "source_lines": [2], "amount_text": "25.000", "category_id": "food"},
    {"name": "BÁNH MÌ", "source_lines": [1], "amount_text": None, "category_id": "fake"},
])
def test_receipt_suggestions_reject_unverifiable_fields(fake_gateway, item):
    url, _, replies = fake_gateway
    replies.append((200, _completion({"items": [item]})))
    with pytest.raises(ValueError):
        suggest_items("BÁNH MÌ 25.000\nTAM TINH 25.000", ChatCompletions(url, "mock-school-model", ""))


def test_receipt_suggestions_keep_verified_clinic_items_when_one_citation_is_incomplete(fake_gateway):
    url, _, replies = fake_gateway
    valid = {"name": "KHAM TONG QUAT", "source_lines": [1], "amount_text": "180.000", "category_id": "other"}
    separate_price = {"name": "XET NGHIEM MAU", "source_lines": [2], "amount_text": "250.000", "category_id": "other"}
    supplies = {"name": "VẬT TƯ Y TẾ", "source_lines": [4], "amount_text": None, "category_id": "other"}
    total = {"name": "Thanh toán", "source_lines": [5], "amount_text": "430.000", "category_id": "other"}
    model_items = [valid, separate_price, supplies, total, {"name": "Dòng không đủ trường"}]
    replies.append((200, _completion({"items": model_items})))
    text = "KHAM TONG QUAT 180.000\nXET NGHIEM MAU\n250.000 VNĐ\nVẬT TƯ Y TẾ\nThanh toán 430.000"

    result = suggest_items(text, ChatCompletions(url, "mock-school-model", ""))

    assert result == {"items": [valid, {**separate_price, "source_lines": [2, 3]}, supplies]}


def test_receipt_suggestions_never_borrow_price_from_next_purchase(fake_gateway):
    url, _, replies = fake_gateway
    indexed_badly = {"name": "XET NGHIEM MAU", "source_lines": [1], "amount_text": "250.000", "category_id": "other"}
    verified = {"name": "KHAM TONG QUAT", "source_lines": [2], "amount_text": "250.000", "category_id": "other"}
    replies.append((200, _completion({"items": [indexed_badly, verified]})))

    result = suggest_items("XET NGHIEM MAU\nKHAM TONG QUAT 250.000", ChatCompletions(url, "mock-school-model", ""))

    assert result == {"items": [verified]}


def test_receipt_text_endpoint_forwards_text_without_changing_finances(tmp_path, monkeypatch, fake_gateway):
    url, requests, replies = fake_gateway
    key_file = tmp_path / "llm-key"
    key_file.write_text("fake-endpoint-key\n", encoding="ascii")
    monkeypatch.setenv("MONEY_CHAT_AI_URL", url)
    monkeypatch.setenv("MONEY_CHAT_AI_MODEL", "mock-school-model")
    monkeypatch.setenv("MONEY_CHAT_AI_KEY_FILE", str(key_file))
    items = [
        {"name": "BÁNH MÌ", "source_lines": [1], "amount_text": "25.000", "category_id": "food"},
        {"name": "NƯỚC RỬA CHÉN", "source_lines": [2], "amount_text": "41.500", "category_id": "shopping"},
        {"name": "VÉ XEM PHIM", "source_lines": [3], "amount_text": None, "category_id": "entertainment"},
    ]
    replies.extend([(200, _completion({"items": items})), (429, {"error": "fake-endpoint-key"})])
    client = TestClient(create_app(tmp_path / "data"))
    payload = {"text": "BÁNH MÌ 25.000\nNƯỚC RỬA CHÉN 41.500\nVÉ XEM PHIM"}
    assert client.post("/api/receipt/items", json=payload).status_code == 401
    auth = client.post("/api/auth/register", json={"email": "receipt@example.test", "password": "example123"})
    headers = {"Authorization": "Bearer " + auth.json()["token"]}
    credential_file = tmp_path / "demo-access.sha256"
    credential_file.write_text(hashlib.sha256(b"mock-demo-key").hexdigest(), encoding="ascii")
    monkeypatch.setenv("MONEYBOT_RECEIPT_ACCESS_HASH_FILE", str(credential_file))
    assert client.post("/api/receipt/items", headers=headers, json=payload).status_code == 403
    assert client.post("/api/receipt/items", headers={**headers, "X-MoneyBot-Demo-Key": "wrong"},
                       json=payload).status_code == 403
    headers["X-MoneyBot-Demo-Key"] = "mock-demo-key"
    assert client.post("/api/receipt/items", headers=headers, json={"text": " "}).status_code == 400
    assert client.post("/api/receipt/items", headers=headers, json={"text": "x" * 12001}).status_code == 422
    assert not requests

    before = client.get("/api/chat/android", headers=headers).json()
    result = client.post("/api/receipt/items", headers=headers, json=payload)
    assert result.status_code == 200
    assert result.json() == {"items": items}
    assert requests[0][1] == "Bearer fake-endpoint-key"
    assert "mock-demo-key" not in json.dumps(requests[0][3])
    assert list(json.loads(requests[0][3]["messages"][1]["content"]).values()) == payload["text"].splitlines()
    assert client.get("/api/chat/android", headers=headers).json() == before

    failure = client.post("/api/receipt/items", headers=headers, json=payload)
    assert failure.status_code == 502
    assert "fake-endpoint-key" not in failure.text
    monkeypatch.delenv("MONEY_CHAT_AI_URL")
    assert client.post("/api/receipt/items", headers=headers, json=payload).status_code == 503
    credential_file.write_text(hashlib.sha256(b"rotated").hexdigest(), encoding="ascii")
    assert client.post("/api/receipt/items", headers=headers, json=payload).status_code == 403


def test_internet_demo_requires_key_before_registration_or_body_parsing(tmp_path, monkeypatch):
    monkeypatch.setenv("MONEYBOT_REQUIRE_DEMO_KEY", "1")
    monkeypatch.delenv("MONEYBOT_RECEIPT_ACCESS_HASH_FILE", raising=False)
    with pytest.raises(RuntimeError, match="requires a valid SHA-256"):
        create_app(tmp_path / "data")
    credential_file = tmp_path / "demo-access.sha256"
    credential_file.write_text(hashlib.sha256(b"correct-demo-key").hexdigest(), encoding="ascii")
    monkeypatch.setenv("MONEYBOT_RECEIPT_ACCESS_HASH_FILE", str(credential_file))
    with TestClient(create_app(tmp_path / "data")) as client:
        assert client.get("/openapi.json").status_code == 403
        assert client.post("/api/auth/register", content="malformed").status_code == 403
        assert client.get("/api/health", headers={"X-MoneyBot-Demo-Key": "wrong"}).status_code == 403
        headers = {"X-MoneyBot-Demo-Key": "correct-demo-key"}
        health = client.get("/api/health", headers=headers)
        assert health.status_code == 200
        assert health.headers["Cache-Control"] == "private, no-store"
        assert client.get("/api/chat/android", headers=headers).status_code == 401
        credential_file.write_text(hashlib.sha256(b"rotated").hexdigest(), encoding="ascii")
        assert client.get("/api/health", headers=headers).status_code == 403
        assert client.get("/api/health", headers={"X-MoneyBot-Demo-Key": "rotated"}).status_code == 200
        credential_file.unlink()
        assert client.get("/api/health", headers=headers).status_code == 503
