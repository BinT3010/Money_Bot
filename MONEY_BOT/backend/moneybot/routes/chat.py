"""Chat và hóa đơn ảnh/PDF trong Chat. Mọi thao tác ghi đi qua store.once + Idempotency-Key."""
import hashlib
import os
from threading import BoundedSemaphore
from typing import Annotated, Literal

from fastapi import Depends, File, Form, Header, HTTPException, UploadFile
from pydantic import Field, StrictInt

from moneybot import demo_access
from moneybot.finance import FinanceStore
from moneybot.llm import ChatCompletions, configured_chat_settings
from moneybot.money_chat.models import Draft
from moneybot.ocr import extract_text, receipt_fields
from moneybot.receipt_ai import MAX_OCR_CHARS, suggest_items
from moneybot.routes import StrictModel


class WalletNotification(StrictModel):
    """Trường đã tách trên máy từ thông báo trừ tiền của ví; không nhận nguyên văn thông báo."""
    source: Literal["momo"]
    amount_vnd: StrictInt
    date: str = Field(max_length=10)
    note: str = Field(default="", max_length=300)
    merchant: str = Field(default="", max_length=120)


class ChatAction(StrictModel):
    action: Literal["send", "edit", "confirm", "cancel", "retry"]
    text: str = Field(default="", max_length=2000)
    draft_id: str = ""
    version: StrictInt = 0
    fields: dict = Field(default_factory=dict)


class ReceiptText(StrictModel):
    text: str = Field(min_length=1, max_length=MAX_OCR_CHARS)


def _receipt_access(key: str):
    path = os.environ.get(demo_access.HASH_FILE_ENV)
    if not path:
        return
    try:
        expected = demo_access.read_hash(path)
    except (OSError, ValueError):
        raise HTTPException(503, "Máy chủ chưa tải được cấu hình phân loại AI.") from None
    if not demo_access.matches(key, expected):
        raise HTTPException(403, demo_access.DENIED)


def register(app, d):
    school_requests = BoundedSemaphore(2)

    @app.post("/api/receipt/items")
    def receipt_items(body: ReceiptText, access_key: Annotated[str, Header(alias=demo_access.HEADER)] = "",
                      _user=Depends(d.user)):
        """Return review-only item suggestions without changing the user's draft."""
        _receipt_access(access_key)
        if not body.text.strip():
            raise ValueError("Nhập văn bản hóa đơn trước khi phân loại.")
        if not school_requests.acquire(blocking=False):
            raise HTTPException(429, "Dịch vụ phân loại đang bận. Hãy thử lại.")
        try:
            try:
                settings = configured_chat_settings()
                if settings is None:
                    raise HTTPException(503, "Máy chủ chưa bật phân loại bằng AI.")
                classifier = ChatCompletions(*settings)
            except ValueError:
                raise HTTPException(503, "Cấu hình phân loại bằng AI chưa hợp lệ.") from None
            try:
                return suggest_items(body.text, classifier)
            except ValueError:
                raise HTTPException(502, "AI chưa trả về kết quả phân loại hợp lệ. Hãy thử lại.") from None
        finally:
            school_requests.release()

    @app.get("/api/chat/{sid}")
    def chat_get(sid: str, s: FinanceStore = Depends(d.store)):
        with s.atomic():
            state = d.snapshot(d.engine(s, sid))
            if state["draft"]:
                text = s.receipt_text(state["draft"]["id"])
                if text is not None:
                    state["ocr_text"] = text
            return state

    @app.post("/api/chat/{sid}")
    def chat_action(sid: str, body: ChatAction, k: str = Depends(d.key), s: FinanceStore = Depends(d.store)):
        e = d.engine(s, sid)
        def apply():
            if body.action == "send":
                message = e.send(body.text)
            elif body.action == "edit":
                message = e.edit(body.draft_id, body.version, body.fields)
            elif body.action == "confirm":
                message = e.confirm(body.draft_id, body.version)
            elif body.action == "cancel":
                current = e.snapshot()["draft"]
                if not current or (current["id"], current["version"]) != (body.draft_id, body.version):
                    raise ValueError("Bản nháp đã thay đổi; tải lại trước khi hủy.")
                message = e.send("hủy")
            else:
                message = e.retry()
            return d.snapshot(e, message)
        return s.once(k, [sid, body.model_dump()], apply)

    @app.post("/api/chat/{sid}/notification")
    def notification(sid: str, body: WalletNotification, k: str = Depends(d.key), s: FinanceStore = Depends(d.store)):
        """Thông báo ví -> bản nháp chờ xác nhận như hóa đơn ảnh. Không ghi khoản chi ở bước này."""
        e = d.engine(s, sid)
        def apply():
            state = e.store.load_session(sid)
            if state["draft"] or state["pending"]:
                raise ValueError("Hãy hoàn tất hoặc hủy bản nháp hiện tại trước khi thêm khoản từ MoMo.")
            note, merchant = body.note.strip(), body.merchant.strip()
            # Phân loại theo lời nhắn; không suy danh mục chỉ từ tên cửa hàng/người nhận.
            fields = {"amount_vnd": body.amount_vnd, "date": body.date, "date_source": "notification",
                      "description": note or "Chi tiêu MoMo"}
            if merchant:
                fields["merchant"] = merchant
            state["draft"] = Draft(intent="record_expense").to_dict()
            state["history"].append({"role": "user", "content": "[Thông báo MoMo]"})
            message = e.merge(state, fields)
            return {**d.snapshot(e, message), "notification_note": "Kiểm tra số tiền, ngày và danh mục trước khi xác nhận."}
        return s.once(k, [sid, "notification", body.model_dump()], apply)

    @app.post("/api/chat/{sid}/receipt")
    def receipt(
        sid: str,
        file: UploadFile = File(...),
        k: str = Depends(d.key),
        s: FinanceStore = Depends(d.store),
        replace_draft_id: Annotated[str | None, Form(min_length=1, max_length=80)] = None,
        replace_draft_version: Annotated[int | None, Form(ge=1)] = None,
    ):
        if (replace_draft_id is None) != (replace_draft_version is None):
            raise ValueError("Cần mã và phiên bản để thay bản nháp.")
        replacement = (replace_draft_id, replace_draft_version) if replace_draft_id else None
        e = d.engine(s, sid)
        content = file.file.read(10 * 1024 * 1024 + 1)
        if len(content) > 10 * 1024 * 1024:
            raise ValueError("Tệp tối đa 10 MB.")
        digest = hashlib.sha256(content).hexdigest()
        payload = [sid, "receipt", digest]
        if replacement:
            payload.extend(replacement)
        cached = s.cached(k, payload)
        if cached is not None:
            return cached

        def editable_state():
            state = e.store.load_session(sid)
            draft = state["draft"]
            if state["pending"] or (draft and replacement is None):
                raise ValueError("Hãy hoàn tất hoặc hủy bản nháp hiện tại trước khi gửi hóa đơn.")
            if replacement and (not draft or (draft["id"], draft["version"]) != replacement):
                raise HTTPException(409, "Bản nháp đã thay đổi. Hãy tải lại trước khi thay bản nháp.")
            return state

        editable_state()
        # Read the upload before replacing the draft. Check the draft again
        # inside the transaction in case another tab edited it during OCR.
        text = extract_text(content)
        fields, issues = receipt_fields(text, d.today())

        def apply():
            state = editable_state()
            draft = Draft(intent="record_expense", fields=fields, issues=issues).to_dict()
            state.update(draft=draft, switch_text=None)
            state["history"].append({"role": "user", "content": "[Ảnh/PDF hóa đơn]"})
            message = e.evaluate(state)
            return {**d.snapshot(e, message), "ocr_text": text[:MAX_OCR_CHARS],
                    "ocr_note": "OCR có thể sai, đặc biệt dấu tiếng Việt. Kiểm tra tiền/ngày/danh mục trước xác nhận."}

        return s.once(k, payload, apply)
