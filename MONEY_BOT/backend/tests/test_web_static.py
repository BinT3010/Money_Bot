"""Web PC client: static files are served from /web on the same origin as /api."""
from pathlib import Path

from fastapi import FastAPI
from fastapi.testclient import TestClient
import pytest

from moneybot.app import WEB_DIR, create_app, mount_web

SCREENS = ['auth', 'chat', 'stats', 'budget', 'bills', 'account', 'transaction-editor']


@pytest.fixture
def client(tmp_path):
    with TestClient(create_app(tmp_path)) as c:
        yield c


def test_index_is_served_with_shell(client):
    page = client.get('/web/')
    assert page.status_code == 200
    assert page.headers['content-type'].startswith('text/html')
    assert 'js/app.js' in page.text and 'id="content"' in page.text
    assert "frame-ancestors 'none'" in page.headers["Content-Security-Policy"]
    assert client.get('/web/config.json').json() == {"registration": True}


def test_hosted_web_has_sign_in_only(tmp_path, monkeypatch):
    monkeypatch.setenv("MONEYBOT_SIGN_IN_ONLY", "1")
    with TestClient(create_app(tmp_path)) as client:
        assert client.get("/", follow_redirects=False).headers["location"] == "/web/"
        assert client.get("/web/").status_code == 200
        assert client.get("/web/config.json").json() == {"registration": False}
        assert client.get("/api/transactions?month=2026-12").status_code == 401


def test_bare_web_path_redirects_to_index(client):
    response = client.get('/web', follow_redirects=False)
    assert response.status_code in (301, 302, 307, 308)
    assert response.headers['location'] == '/web/'


@pytest.mark.parametrize('name', SCREENS)
def test_every_registered_screen_module_is_served(client, name):
    response = client.get(f'/web/js/screens/{name}.js')
    assert response.status_code == 200
    assert 'javascript' in response.headers['content-type']


def test_app_registers_each_screen_module():
    source = (WEB_DIR / 'js' / 'app.js').read_text(encoding='utf-8')
    for name in SCREENS:
        if name != 'transaction-editor':
            assert f"./screens/{name}.js" in source


def test_screen_modules_use_shared_client_only():
    for path in (WEB_DIR / 'js' / 'screens').glob('*.js'):
        text = path.read_text(encoding='utf-8')
        assert 'fetch(' not in text, f'{path.name} must call the API through ctx.api'
        assert 'localStorage' not in text, f'{path.name} must not keep financial state in the browser'


def test_api_errors_stay_json(client):
    response = client.get('/api/does-not-exist')
    assert response.status_code == 404
    assert response.json()['message']


def test_missing_web_directory_is_skipped(tmp_path):
    app = FastAPI()
    mount_web(app, Path(tmp_path) / 'absent')
    assert TestClient(app).get('/web/').status_code == 404
