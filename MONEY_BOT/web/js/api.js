// HTTP client duy nhất của web PC — CHỦ SỞ HỮU: Dũng (feature/web-foundation).
// Màn hình KHÔNG tự gọi fetch; chỉ dùng call()/upload()/retry() ở đây.
// Giữ cùng ngữ nghĩa với Android ApiClient/HttpExecutor:
//  - Mọi yêu cầu ghi (trừ /auth/*) được lưu là "đang chờ" TRƯỚC khi gửi.
//  - Thử lại dùng nguyên Idempotency-Key và body, kể cả sau khi tải lại trang.
//  - 4xx (trừ 401) là từ chối rõ ràng -> xóa yêu cầu chờ; 5xx/mất mạng -> giữ lại.
//  - 401 -> xóa phiên đăng nhập, giữ yêu cầu chờ để kiểm tra sau khi đăng nhập lại.
// Không chứa logic tiền, phân loại hay kho tài chính riêng.

export const API_BASE = '/api';
const KEYS = { token: 'moneybot.web.token', email: 'moneybot.web.email', pending: 'moneybot.web.pending' };

export class ApiError extends Error {
  constructor(message, status = 0) { super(message); this.status = status; }
}

function read(key) { try { return localStorage.getItem(key) || ''; } catch { return ''; } }
function write(key, value) {
  try { value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value); } catch { /* trình duyệt chặn lưu trữ */ }
}

let busy = false;
let pendingUpload = null; // File không lưu được vào localStorage: chỉ giữ trong bộ nhớ của tab.
let unauthorizedHandler = () => {};

export function onUnauthorized(handler) { unauthorizedHandler = handler; }
export function isBusy() { return busy; }

export const session = {
  token: () => read(KEYS.token),
  email: () => read(KEYS.email),
  save(result) {
    const waiting = storedPending();
    if (waiting && waiting.owner && waiting.owner !== result.email) {
      throw new ApiError('Cần đăng nhập lại tài khoản đã gửi yêu cầu đang chờ để kiểm tra kết quả.');
    }
    write(KEYS.token, result.token); write(KEYS.email, result.email);
  },
  clear() { write(KEYS.token, null); write(KEYS.email, null); },
};

function storedPending() {
  try { return JSON.parse(read(KEYS.pending) || 'null'); } catch { return null; }
}
export function pending() { return Boolean(pendingUpload || storedPending()); }
function clearPending() { pendingUpload = null; write(KEYS.pending, null); }

export function newKey() {
  if (globalThis.crypto && crypto.randomUUID) {
    try { return crypto.randomUUID(); } catch { /* không phải secure context (http qua IP LAN) */ }
  }
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

/** Gọi API. path không có tiền tố /api, ví dụ call('GET', '/summary?month=2026-11'). */
export async function call(method, path, body = null) {
  const mutation = method !== 'GET' && !path.startsWith('/auth/');
  if (busy) throw new ApiError('Đang xử lý yêu cầu trước, vui lòng chờ.');
  if (mutation && pending()) throw new ApiError('Có yêu cầu chưa rõ kết quả. Bấm "Kiểm tra yêu cầu đang chờ".');
  const request = { method, path, body, owner: session.email(), key: newKey() };
  if (mutation) write(KEYS.pending, JSON.stringify(request));
  return execute(request, mutation, null);
}

/** Gửi hóa đơn/ảnh/PDF dạng multipart field "file" (ví dụ '/chat/web/receipt'). */
export async function upload(path, file) {
  if (busy || pending()) throw new ApiError('Hãy hoàn tất yêu cầu đang chờ trước.');
  const request = { method: 'POST', path, body: null, owner: session.email(), key: newKey() };
  pendingUpload = { request, file };
  return execute(request, true, file);
}

/** Gửi lại đúng yêu cầu đang chờ (cùng key) để biết kết quả thật. */
export async function retry() {
  if (busy) throw new ApiError('Đang xử lý, vui lòng chờ.');
  if (pendingUpload) return execute(pendingUpload.request, true, pendingUpload.file);
  const request = storedPending();
  if (!request) throw new ApiError('Không có yêu cầu đang chờ.');
  return execute(request, true, null);
}

async function execute(request, durable, file) {
  busy = true;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), file ? 180000 : 30000);
  try {
    const headers = { Accept: 'application/json', 'Idempotency-Key': request.key };
    const token = session.token();
    if (token) headers.Authorization = 'Bearer ' + token;
    let body;
    if (file) {
      body = new FormData();
      body.append('file', file, file.name || 'receipt');
    } else if (request.body !== null && request.body !== undefined) {
      headers['Content-Type'] = 'application/json; charset=utf-8';
      body = JSON.stringify(request.body);
    }
    let response;
    try {
      response = await fetch(API_BASE + request.path, { method: request.method, headers, body, signal: controller.signal });
    } catch {
      throw new ApiError('Không kết nối được máy chủ.' + waitingHint());
    }
    const text = await response.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = null; }
    if (!response.ok) {
      if (durable && response.status < 500 && response.status !== 401) clearPending();
      if (response.status === 401) { session.clear(); unauthorizedHandler(); }
      const message = (data && data.message) || ('HTTP ' + response.status);
      throw new ApiError(message + waitingHint(), response.status);
    }
    if (durable) clearPending();
    return data;
  } finally {
    clearTimeout(timer);
    busy = false;
  }
}

function waitingHint() {
  return pending() ? '\nYêu cầu được giữ lại; bấm "Kiểm tra yêu cầu đang chờ".' : '';
}
