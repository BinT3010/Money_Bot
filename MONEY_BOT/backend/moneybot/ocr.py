"""OCR thực chạy cục bộ bằng ONNX; PDF có text dùng text layer, bản scan dùng OCR.

Không xem confidence là độ chính xác đã đo. Kết quả chỉ tạo bản nháp cần người dùng sửa/xác nhận.
"""
import io
import re
import threading
from contextlib import closing
from datetime import date
from PIL import Image, ImageOps
from moneybot.money_chat.parser import fold, RuleInterpreter
from moneybot.classification import TeamClassifier

_lock = threading.Lock()
_engine = None
Image.MAX_IMAGE_PIXELS = 20_000_000


def image_text(image):
    global _engine
    import numpy as np
    from rapidocr_onnxruntime import RapidOCR
    image = ImageOps.exif_transpose(image).convert("RGB")
    if image.width * image.height > 20_000_000:
        raise ValueError("Ảnh quá lớn; tối đa 20 megapixel.")
    image.thumbnail((2400, 2400))
    with _lock:
        if _engine is None:
            _engine = RapidOCR(intra_op_num_threads=2, inter_op_num_threads=2)
        rows, _ = _engine(np.asarray(image))
        if rows:
            spans = [np.ptp(box, axis=0) for box, _, _ in rows]
            if sum(height > 1.5 * width for width, height in spans) > len(rows) / 2:
                upright, _ = _engine(np.asarray(image.transpose(Image.Transpose.ROTATE_90)))
                if upright:
                    rows = upright
    if not rows:
        return ""
    # OCR thường trả nhãn TOTAL và số tiền thành hai box riêng cùng một dòng.
    lines = []
    for box, text, score in sorted(rows, key=lambda r: sum(p[1] for p in r[0]) / 4):
        cy = sum(p[1] for p in box) / 4
        height = max(p[1] for p in box) - min(p[1] for p in box)
        if lines and abs(lines[-1][0] - cy) < max(8, height * 0.5):
            lines[-1][1].append((min(p[0] for p in box), text))
        else:
            lines.append((cy, [(min(p[0] for p in box), text)]))
    return "\n".join(" ".join(t for _, t in sorted(parts)) for _, parts in lines)


def extract_text(content):
    if not content or len(content) > 10 * 1024 * 1024:
        raise ValueError("Tệp phải từ 1 byte đến 10 MB.")
    if content.startswith(b"%PDF"):
        import pypdfium2 as pdfium
        texts = []
        try:
            with pdfium.PdfDocument(content) as doc:
                if not 1 <= len(doc) <= 5:
                    raise ValueError("PDF tối đa 5 trang.")
                for page in doc:
                    with closing(page):
                        with closing(page.get_textpage()) as tp:
                            text = tp.get_text_range().strip()
                        if len(text) < 20:
                            if page.get_width() * page.get_height() * 4 > 20_000_000:
                                raise ValueError("Kích thước trang PDF quá lớn.")
                            bitmap = page.render(scale=2)
                            try:
                                text = image_text(bitmap.to_pil())
                            finally:
                                bitmap.close()
                        texts.append(text)
        except ValueError:
            raise
        except Exception as exc:
            raise ValueError("Không đọc được PDF; kiểm tra tệp hoặc bỏ mật khẩu.") from exc
        return "\n".join(texts)
    try:
        with Image.open(io.BytesIO(content)) as image:
            if image.format not in {"JPEG", "PNG", "WEBP"}:
                raise ValueError("Chỉ nhận PNG, JPEG, WEBP hoặc PDF.")
            return image_text(image)
    except ValueError:
        raise
    except Exception as exc:
        raise ValueError("Không đọc được ảnh hóa đơn.") from exc


def merchant_from_receipt(lines):
    """Use explicit seller labels or a name before a receipt heading, never an item guess."""
    labels = {"cua hang", "ten cua hang", "merchant", "store", "nha hang", "don vi ban hang"}
    candidates, excluded = set(), set()
    for index, line in enumerate(lines):
        label, separator, value = line.partition(":")
        if separator and fold(label).strip() in labels:
            excluded.add(index)
            candidates.add(value.strip())
    if not excluded and len(lines) > 1:
        # A lone first line may be a product, address or receipt title. Require
        # structural evidence: seller name immediately before the receipt title.
        title = fold(lines[1]).strip()
        name = lines[0]
        if (title in {"receipt", "invoice", "hoa don", "hoa don ban hang", "hoa don thanh toan", "phieu tinh tien"}
                and 2 <= len(name) <= 120 and re.search(r"[^\W\d_]", name)
                and not re.search(r"\d|:|@|https?://", name)
                and fold(name).strip() not in {"receipt", "invoice", "hoa don", "thank you", "cam on"}):
            candidates.add(name)
            excluded.add(0)
    if not candidates:
        return None, {}, excluded
    if len(candidates) != 1 or not next(iter(candidates)) or len(next(iter(candidates))) > 120:
        return None, {"merchant": "Không đọc chắc chắn tên cửa hàng; hãy kiểm tra và nhập lại."}, excluded
    return candidates.pop(), {}, excluded


_FINAL_TOTAL = re.compile(
    r"\b(tong (?:so )?tien (?:phai )?thanh toan|(?:so tien )?phai thanh toan|"
    r"tong thanh toan|tong cong|(?:grand )?total|amount due)(?=\W|\d|$)"
)
_LINE_TOTAL = re.compile(r"\b(tong (?:so )?tien|thanh tien|thanh toan)(?=\W|\d|$)")
_NOT_TOTAL = re.compile(r"\b(sub\s*total|tam tinh|tien khach|tien thua|da tam|so tien con lai)\b")
_AMOUNT = re.compile(r"\d[\d., ]*\d|\d")
_ADVANCE = re.compile(r"\b(?:tong )?so tien da tam\b")
_BALANCE = re.compile(r"\bso tien con lai\b")
_STANDALONE_AMOUNT = re.compile(r"\s*\d[\d., ]*(?:đ|d|₫|vn[đd])?\.?\s*", re.I)


def _signed_amounts(line):
    amounts = set()
    for match in _AMOUNT.finditer(line):
        raw = match.group().replace(" ", "")
        decimal = re.search(r"[.,](\d{1,2})$", raw)
        if decimal:
            if int(decimal[1]) != 0:
                continue
            raw = raw[:decimal.start()]
        value = int(re.sub(r"\D", "", raw))
        if 0 < value <= 10**12:
            negative = (line[:match.start()].rstrip().endswith(("-", "−", "("))
                        or line[match.end():].lstrip().startswith(("-", "−")))
            amounts.add(-value if negative else value)
    return amounts


def _printed_total(lines, normalized):
    for pattern in (_FINAL_TOTAL, _LINE_TOTAL):
        candidates = {
            amount
            for line, folded in zip(lines, normalized)
            if pattern.search(folded) and not _NOT_TOTAL.search(folded)
            for amount in _signed_amounts(line)
        }
        if candidates:
            return next(iter(candidates)) if len(candidates) == 1 and min(candidates) > 0 else None
    return None


def _payment_amount(line, pattern):
    label = pattern.search(line)
    tail = line[label.end():]
    if ":" in tail:
        tail = tail.split(":", 1)[1]
    match = re.match(r"\s*[-−(]?\s*\d[\d., ]*\s*[-−)]?", tail)
    if not match:
        return None
    return next(iter(_signed_amounts(match[0])), None)


def _verified_payment(lines, normalized):
    advances = [index for index, line in enumerate(normalized) if _ADVANCE.search(line)]
    balances = [index for index, line in enumerate(normalized) if _BALANCE.search(line)]
    if len(advances) != 1 or len(balances) != 1:
        return None
    advance_index, balance_index = advances[0], balances[0]
    if not 0 < advance_index < balance_index:
        return None
    advance = _payment_amount(normalized[advance_index], _ADVANCE)
    balance = _payment_amount(normalized[balance_index], _BALANCE)
    if advance is None or advance <= 0 or balance is None:
        return None
    printed = lines[advance_index - 1]
    total = advance - balance
    # The accounting relation verifies a printed total. It never supplies a
    # missing amount and never treats the negative balance as a new payment.
    if total > 0 and _STANDALONE_AMOUNT.fullmatch(printed) and _signed_amounts(printed) == {total}:
        return {"total_vnd": total, "advance_vnd": advance, "balance_vnd": balance}
    return None


def receipt_fields(text, today):
    """Read the final printed amount and leave uncertain fields for review."""
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    normalized = [fold(line) for line in lines]
    payment = _verified_payment(lines, normalized)
    amount = payment["total_vnd"] if payment else _printed_total(lines, normalized)
    merchant, issues, merchant_lines = merchant_from_receipt(lines)
    fields = {"description": "Chi tiêu theo hóa đơn" if merchant_lines else (lines[0][:300] if lines else "")}
    if merchant:
        fields["merchant"] = merchant
    if re.search(r"\b(USD|EUR|GBP|JPY|CNY|THB)\b|[$€£¥]", text, re.I):
        issues["amount_vnd"] = "Phát hiện ngoại tệ; ứng dụng chỉ lưu VND. Hãy nhập số tiền VND thực đã chi, không tự chuyển đổi."
    elif amount is None:
        issues["amount_vnd"] = "Không đọc chắc chắn tổng tiền; hãy nhập số tiền trên hóa đơn."
    else:
        fields.update(amount_vnd=amount, receipt_total_vnd=amount)
        if payment:
            fields["receipt_payment"] = payment
    dates = re.findall(r"\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\b", text)
    unique = set()
    for d, m, y in dates:
        try:
            unique.add(date(int(y), int(m), int(d)).isoformat())
        except ValueError:
            issues["date"] = "Ngày trên hóa đơn không hợp lệ; hãy kiểm tra."
    for value in re.findall(r"\b\d{4}-\d{2}-\d{2}\b", text):
        try:
            unique.add(date.fromisoformat(value).isoformat())
        except ValueError:
            issues["date"] = "Ngày trên hóa đơn không hợp lệ; hãy kiểm tra."
    if len(unique) == 1:
        fields.update(date=unique.pop(), date_source="ocr")
    elif len(unique) > 1:
        issues["date"] = "Hóa đơn có nhiều ngày; hãy chọn ngày chi."
    elif "date" not in issues:
        issues["date"] = "Không đọc được ngày trên hóa đơn; hãy nhập ngày chi."
    # Seller names are evidence for merchant only, not evidence for category.
    category_text = "\n".join(line for index, line in enumerate(lines) if index not in merchant_lines)
    category = TeamClassifier().classify(category_text)
    folded = fold(category_text)
    medical = re.search(r"\b(vien phi|kham benh|phi kham|bhyt)\b", folded) or (
        payment and re.search(r"\bdich vu\b", folded) and re.search(r"\bkham\b", folded)
    )
    if medical:
        fields["description"] = "Viện phí"
        category = "other"
    elif re.search(r"\btien nuoc\b", folded) and re.search(r"\b(dinh muc|tieu thu|nuoc sinh hoat)\b", folded):
        fields["description"] = "Tiền nước"
        category = "utilities"
    if category:
        fields.update(category_id=category, category_source="suggested")
    return fields, issues
