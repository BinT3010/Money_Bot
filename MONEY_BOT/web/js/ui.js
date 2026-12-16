// Tiện ích hiển thị dùng chung — CHỦ SỞ HỮU: Dũng (feature/web-foundation).
// Chỉ định dạng/hiển thị. Không tính tổng, cảnh báo, gợi ý: những giá trị đó lấy từ API.
// Cần thêm helper dùng chung? Gửi yêu cầu nhỏ cho Dũng, đừng sửa file này trong nhánh màn hình.

export const TIMEZONE = 'Asia/Ho_Chi_Minh';

// Sáu mã danh mục hiện hành (giữ nguyên thứ tự/nhãn với Android MainActivity).
export const CATEGORIES = [
  ['food', 'Ăn uống'],
  ['shopping', 'Tiêu dùng/Mua sắm'],
  ['transport', 'Đi lại'],
  ['utilities', 'Hóa đơn tiện ích'],
  ['entertainment', 'Giải trí'],
  ['other', 'Khác'],
];

export function categoryLabel(code) {
  const found = CATEGORIES.find(([id]) => id === code);
  return found ? found[1] : 'Chưa chọn';
}

/** Nhãn trạng thái hạn mức do backend trả về (WARNING/REACHED/OVER/NORMAL/khác). */
export function alertLabel(code) {
  switch (code) {
    case 'WARNING': return 'Sắp đạt hạn mức';
    case 'REACHED': return 'Đã đạt 100% hạn mức';
    case 'OVER': return 'Đã vượt hạn mức';
    case 'NORMAL': return 'Trong hạn mức';
    default: return 'Chưa đặt hạn mức';
  }
}

/** Tiền là số nguyên VND: 1234567 -> "1,234,567 đ" (giống Android "%,d đ"). */
export function money(value) {
  if (value === null || value === undefined) return '—';
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return Math.trunc(n).toLocaleString('en-US') + ' đ';
}

/** Đọc ô nhập tiền: bỏ dấu phân cách, chỉ nhận số nguyên không âm. Sai -> null. */
export function parseAmount(text) {
  const digits = String(text ?? '').replace(/[\s,.đ]/g, '');
  if (!/^\d{1,15}$/.test(digits)) return null;
  return Number(digits);
}

function zoned(date, options) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE, ...options }).format(date);
}
/** Ngày hôm nay theo giờ Việt Nam, yyyy-MM-dd. */
export function today() { return zoned(new Date(), { year: 'numeric', month: '2-digit', day: '2-digit' }); }
/** Tháng hiện tại theo giờ Việt Nam, yyyy-MM. */
export function currentMonth() { return today().slice(0, 7); }
/** Cộng/trừ tháng trên chuỗi yyyy-MM. */
export function shiftMonth(month, delta) {
  const [y, m] = month.split('-').map(Number);
  const index = y * 12 + (m - 1) + delta;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}
/** "2026-11" -> "Tháng 11/2026". */
export function monthLabel(month) {
  const [y, m] = month.split('-');
  return `Tháng ${Number(m)}/${y}`;
}

/**
 * Tạo phần tử DOM: h('button', { class: 'btn', onclick: fn }, 'Lưu').
 * Chuỗi con luôn là text (không chèn HTML) để tránh XSS từ dữ liệu người dùng.
 */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (name.startsWith('on') && typeof value === 'function') el.addEventListener(name.slice(2), value);
    else if (name === 'class') el.className = value;
    else if (name === 'dataset') Object.assign(el.dataset, value);
    else if (value === true) el.setAttribute(name, '');
    else el.setAttribute(name, value);
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

/** Ô nhập có nhãn. Trả về { field, input }. */
export function field(label, attrs = {}) {
  const id = 'f-' + Math.random().toString(36).slice(2, 9);
  const input = attrs.tag === 'select' || attrs.tag === 'textarea'
    ? h(attrs.tag, { id, ...attrs, tag: null })
    : h('input', { id, type: 'text', ...attrs });
  return { field: h('div', { class: 'field' }, h('label', { for: id }, label), input), input };
}

/** Ô chọn danh mục với sáu mã hiện hành. */
export function categorySelect(selected = '') {
  return h('select', {},
    h('option', { value: '', selected: !selected }, 'Chưa chọn'),
    CATEGORIES.map(([id, label]) => h('option', { value: id, selected: id === selected }, label)));
}

export function button(label, onclick, kind = '') {
  return h('button', { type: 'button', class: ('btn ' + kind).trim(), onclick }, label);
}

export function action(label, work, kind = '') {
  return button(label, async event => {
    const trigger = event.currentTarget;
    trigger.disabled = true;
    try { await work(); }
    catch (problem) { error(problem); }
    finally { trigger.disabled = false; }
  }, kind);
}

export function monthPicker(ctx) {
  const month = field('Tháng', { type: 'month', value: ctx.month, min: '2000-01' });
  month.input.addEventListener('change', () => {
    if (!month.input.value || !month.input.checkValidity()) return;
    ctx.setMonth(month.input.value);
    ctx.refresh();
  });
  return month.field;
}

export function card(...children) { return h('section', { class: 'card' }, ...children); }

/** Thông báo ở thanh trạng thái. kind: '' | 'ok' | 'warn' | 'error'. */
export function status(message, kind = '') {
  const bar = document.getElementById('status');
  if (!bar) return;
  bar.textContent = message || '';
  bar.className = 'status' + (kind ? ' status-' + kind : '');
  bar.hidden = !message;
}
export function error(e) { status(e && e.message ? e.message : String(e || 'Có lỗi, vui lòng thử lại.'), 'error'); }

/** Hộp thoại xác nhận (dùng <dialog>, không dùng window.confirm). Trả về Promise<boolean>. */
export function confirmDialog(title, body, okLabel = 'Xác nhận') {
  return formDialog(title, typeof body === 'string' ? h('p', {}, body) : body, okLabel);
}

/** Hộp thoại có nội dung tùy ý; resolve true khi bấm nút đồng ý. */
export function formDialog(title, content, okLabel = 'Lưu') {
  return new Promise(resolve => {
    const dialog = h('dialog', { class: 'dialog' },
      h('h2', {}, title),
      h('form', { onsubmit: event => { event.preventDefault(); dialog.close(); resolve(true); } }, content,
        h('div', { class: 'dialog-actions' },
          button('Hủy', () => { dialog.close(); resolve(false); }),
          h('button', { class: 'btn primary', type: 'submit' }, okLabel))));
    dialog.addEventListener('cancel', () => resolve(false));
    dialog.addEventListener('close', () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
  });
}
