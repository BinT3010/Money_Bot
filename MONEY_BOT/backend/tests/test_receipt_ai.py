import json
from http.server import BaseHTTPRequestHandler, HTTPServer
from threading import Thread

import pytest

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
    replies.append((200, _completion({"items": items})))
    result = suggest_items("HÓA ĐƠN\nBÁNH MÌ 25.000\nNƯỚC RỬA CHÉN\n41.500\nTỔNG CỘNG 66.500",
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
