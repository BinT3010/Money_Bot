"""MoMo notification capture: draft only, explicit confirmation, idempotent replay."""
from datetime import date
from uuid import uuid4

from fastapi.testclient import TestClient
import pytest
from moneybot.app import create_app

TODAY = date(2026, 11, 26)


@pytest.fixture
def client(tmp_path):
    with TestClient(create_app(tmp_path, lambda: TODAY)) as c:
        auth = c.post('/api/auth/register', json={'email': 'momo@example.test', 'password': 'Password123'}).json()
        c.headers['Authorization'] = 'Bearer ' + auth['token']
        yield c


def notify(c, key=None, **overrides):
    body = {'source': 'momo', 'amount_vnd': 45000, 'date': '2026-11-26', 'note': 'trà sữa', 'merchant': 'Highlands Coffee'}
    body.update(overrides)
    return c.post('/api/chat/android/notification', json=body, headers={'Idempotency-Key': key or uuid4().hex})


def rows(c):
    return c.get('/api/transactions?month=2026-11').json()


def confirm(c, state):
    d = state['draft']
    r = c.post('/api/chat/android', json={'action': 'confirm', 'draft_id': d['id'], 'version': d['version']},
               headers={'Idempotency-Key': uuid4().hex})
    assert r.status_code == 200, r.text
    return r.json()


def test_notification_creates_unsaved_draft_then_confirm_records(client):
    r = notify(client)
    assert r.status_code == 200, r.text
    state = r.json()
    fields = state['draft']['fields']
    assert fields['amount_vnd'] == 45000 and fields['date'] == '2026-11-26'
    assert fields['description'] == 'trà sữa' and fields['merchant'] == 'Highlands Coffee'
    assert fields['category_id'] == 'food' and fields['category_source'] == 'suggested'
    assert state['can_confirm'] is True
    assert rows(client) == []  # chưa ghi trước khi xác nhận
    confirm(client, state)
    saved = rows(client)
    assert len(saved) == 1
    assert (saved[0]['amount_vnd'], saved[0]['category_id'], saved[0]['merchant']) == (45000, 'food', 'Highlands Coffee')


def test_empty_note_requires_category_choice_not_merchant_guess(client):
    state = notify(client, note='', merchant='Highlands Coffee').json()
    fields = state['draft']['fields']
    assert fields['description'] == 'Chi tiêu MoMo'
    assert fields.get('category_id') is None
    assert state['can_confirm'] is False and 'category_id' in state['errors']


def test_same_key_replays_without_second_draft_and_open_draft_blocks(client):
    key = uuid4().hex
    first = notify(client, key)
    again = notify(client, key)
    assert first.json() == again.json()
    other = notify(client, note='ăn trưa', amount_vnd=30000)
    assert other.status_code == 400 and 'bản nháp' in other.json()['message']
    assert rows(client) == []


@pytest.mark.parametrize('override', [
    {'amount_vnd': 0}, {'amount_vnd': -5000}, {'amount_vnd': '45000'}, {'date': '2026-11-27'},
    {'date': '26/11/2026'}, {'source': 'zalopay'}, {'raw_text': 'x'}, {'merchant': 'a' * 121},
])
def test_invalid_notification_is_rejected_or_blocked(client, override):
    r = notify(client, **override)
    if r.status_code == 200:
        assert r.json()['can_confirm'] is False
    else:
        assert r.status_code in {400, 422} and 'message' in r.json()
    assert rows(client) == []


def test_requires_auth_and_idempotency_key(tmp_path):
    with TestClient(create_app(tmp_path, lambda: TODAY)) as c:
        body = {'source': 'momo', 'amount_vnd': 1000, 'date': '2026-11-26'}
        assert c.post('/api/chat/android/notification', json=body, headers={'Idempotency-Key': uuid4().hex}).status_code == 401
