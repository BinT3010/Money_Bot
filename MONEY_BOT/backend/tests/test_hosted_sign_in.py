import sqlite3

from fastapi.testclient import TestClient

from moneybot.app import create_app
from moneybot.auth import Auth


def test_hosted_sign_in_only_works_for_provisioned_accounts(tmp_path, monkeypatch):
    monkeypatch.setenv("MONEYBOT_SIGN_IN_ONLY", "1")
    app = create_app(tmp_path)
    signin = {"email": "teammate@example.test", "password": "fixture-password123"}

    with TestClient(app) as client:
        assert client.get("/docs").status_code == 404
        assert client.post("/api/auth/register", json=signin).status_code == 403
        assert client.post("/api/auth/login", json=signin).status_code == 400
        assert client.post("/api/auth/login", content="x" * 4097).status_code == 413
        assert client.post("/api/chat/android/receipt", content="not multipart").status_code == 401

        accounts = tmp_path / "accounts.sqlite3"
        Auth(accounts).create_user(signin["email"], signin["password"])
        with sqlite3.connect(accounts) as db:
            assert db.execute("SELECT count(*) FROM tokens").fetchone()[0] == 0

        login = client.post("/api/auth/login", content=iter([
            b'{"email":"teammate@example.test",', b'"password":"fixture-password123"}',
        ]), headers={"Content-Type": "application/json"})
        assert login.status_code == 200
        assert client.post("/api/auth/login", content=iter([b"x" * 3000, b"x" * 1097])).status_code == 413
        assert login.headers["Cache-Control"] == "private, no-store"
        token = login.json()["token"]
        headers = {"Authorization": "Bearer " + token}
        assert client.get("/api/chat/android", headers=headers).status_code == 200
        assert client.post("/api/auth/logout", headers=headers).status_code == 200
        assert client.get("/api/chat/android", headers=headers).status_code == 401
