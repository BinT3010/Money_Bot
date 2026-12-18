// One client for the same-origin API and durable, account-scoped retries.
const KEYS = { token: 'moneybot.web.token', email: 'moneybot.web.email' };
const MAX_FILE = 10 * 1024 * 1024;

export class ApiError extends Error {
  constructor(message, status = 0) { super(message); this.status = status; }
}

let database, waiting, sending = false;
let unauthorizedHandler = () => {};
export function onUnauthorized(handler) { unauthorizedHandler = handler; }
export function pending() { return waiting?.owner === session.email() ? waiting : null; }
export function isBusy() { return sending; }

export const session = {
  token: () => sessionStorage.getItem(KEYS.token) || '',
  email: () => sessionStorage.getItem(KEYS.email) || '',
  save(result) {
    sessionStorage.setItem(KEYS.token, result.token);
    sessionStorage.setItem(KEYS.email, result.email);
  },
  clear() {
    sessionStorage.removeItem(KEYS.token);
    sessionStorage.removeItem(KEYS.email);
    waiting = null;
  },
};

function openQueue() {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('moneybot.web', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('pending', { keyPath: 'owner' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new ApiError('Trình duyệt chưa cho phép lưu yêu cầu đang chờ.'));
  });
  return database;
}

async function queue(mode, operation) {
  const db = await openQueue();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('pending', mode);
    const request = operation(tx.objectStore('pending'));
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(new ApiError(tx.error?.name === 'ConstraintError'
      ? 'Còn yêu cầu đang chờ kiểm tra kết quả.'
      : 'Không thể lưu trạng thái yêu cầu trong trình duyệt.'));
  });
}

export async function restorePending() {
  const owner = session.email();
  const item = owner ? await queue('readonly', store => store.get(owner)) : null;
  if (session.email() === owner) waiting = item;
}

async function clearPending(request) {
  await queue('readwrite', store => {
    const record = store.get(request.owner);
    record.onsuccess = () => {
      if (record.result?.key === request.key) store.delete(request.owner);
    };
    return record;
  });
  if (waiting?.key === request.key) waiting = null;
}

export async function config() {
  const response = await fetch('/web/config.json', { redirect: 'error' });
  if (!response.ok) throw new ApiError('Không tải được cấu hình đăng nhập.');
  return response.json();
}

export async function call(method, path, body = null) {
  const mutation = method !== 'GET' && !path.startsWith('/auth/') && path !== '/receipt/items';
  return sendNew(method, path, body, null, mutation);
}

export async function upload(path, file, fields = null) {
  if (!file?.size || file.size > MAX_FILE) throw new ApiError('Dung lượng tệp phải từ 1 byte đến 10 MB.');
  return sendNew('POST', path, fields, file, true);
}

async function sendNew(method, path, body, file, durable) {
  const request = {
    method, path, body, file, owner: session.email(),
    key: Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''),
  };
  if (method === 'GET') return execute(request, false);
  if (sending) throw new ApiError('Đang xử lý yêu cầu trước.');
  sending = true;
  try {
    if (durable) {
      if (!request.owner) throw new ApiError('Chưa đăng nhập.');
      await queue('readwrite', store => store.add(request));
      waiting = request;
    }
    return await execute(request, durable);
  } finally {
    sending = false;
  }
}

export async function retry() {
  if (sending) throw new ApiError('Đang xử lý yêu cầu trước.');
  sending = true;
  try {
    await restorePending();
    const request = pending();
    if (!request) throw new ApiError('Không có yêu cầu đang chờ.');
    return await execute(request, true);
  } finally {
    sending = false;
  }
}

async function execute(request, durable) {
  const token = session.token();
  if (durable && (!token || request.owner !== session.email())) throw new ApiError('Phiên đăng nhập không hợp lệ.');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), request.file ? 180000 : 30000);
  try {
    const headers = { Accept: 'application/json', 'Idempotency-Key': request.key };
    if (token) headers.Authorization = 'Bearer ' + token;
    let body;
    if (request.file) {
      body = new FormData();
      body.append('file', request.file, request.file.name || 'receipt');
      for (const [name, value] of Object.entries(request.body || {})) body.append(name, value);
    } else if (request.body !== null) {
      headers['Content-Type'] = 'application/json; charset=utf-8';
      body = JSON.stringify(request.body);
    }
    let response;
    try {
      response = await fetch('/api' + request.path, {
        method: request.method, headers, body, signal: controller.signal, redirect: 'error',
      });
    } catch {
      throw new ApiError('Không kết nối được máy chủ.');
    }
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      if (durable && response.status < 500 && response.status !== 401 && data?.message) await clearPending(request);
      if (response.status === 401 && token && session.token() === token) {
        session.clear();
        unauthorizedHandler();
      }
      throw new ApiError(data?.message || 'Máy chủ trả về lỗi HTTP ' + response.status, response.status);
    }
    if (data === null) throw new ApiError('Không đọc được phản hồi của máy chủ.');
    if (durable) await clearPending(request);
    return data;
  } finally {
    clearTimeout(timer);
  }
}
