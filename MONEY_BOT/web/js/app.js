// Khung ứng dụng web PC: điều hướng, phiên đăng nhập, thanh trạng thái.
// CHỦ SỞ HỮU: Dũng (feature/web-foundation). Danh sách màn hình đã đăng ký sẵn
// để các nhánh màn hình KHÔNG phải sửa file này — mỗi người chỉ sửa module của mình.
import * as api from './api.js';
import * as ui from './ui.js';

// Hợp đồng màn hình: module xuất `render(root, ctx)` (có thể async).
// root: <div> trống để vẽ; ctx: xem createContext() bên dưới.
const SCREENS = {
  login:   { title: 'Đăng nhập',      load: () => import('./screens/auth.js'),    public: true },
  chat:    { title: 'Thêm khoản chi', load: () => import('./screens/chat.js') },
  stats:   { title: 'Tổng quan',      load: () => import('./screens/stats.js') },
  budget:  { title: 'Ngân sách',      load: () => import('./screens/budget.js') },
  bills:   { title: 'Hóa đơn định kỳ', load: () => import('./screens/bills.js') },
  account: { title: 'Tài khoản',      load: () => import('./screens/account.js') },
};
const DEFAULT_SCREEN = 'chat';
const MONTH_KEY = 'moneybot.web.month';

let month = (() => { try { return sessionStorage.getItem(MONTH_KEY) || ui.currentMonth(); } catch { return ui.currentMonth(); } })();

function createContext(name) {
  return {
    api,            // call / upload / retry / pending / session
    ui,             // h, money, field, status, formDialog...
    screen: name,
    get month() { return month; },
    setMonth(value) {
      month = value;
      try { sessionStorage.setItem(MONTH_KEY, value); } catch { /* bỏ qua */ }
    },
    navigate,       // navigate('stats')
    refresh: show,  // vẽ lại màn hình hiện tại
  };
}

export function navigate(name) {
  if (location.hash === '#/' + name) show(); else location.hash = '#/' + name;
}

function current() {
  const name = location.hash.replace(/^#\/?/, '');
  return SCREENS[name] ? name : DEFAULT_SCREEN;
}

function renderNav(active) {
  const nav = document.getElementById('nav');
  nav.replaceChildren(...Object.entries(SCREENS).filter(([, s]) => !s.public).map(([name, s]) =>
    ui.h('a', { href: '#/' + name, class: 'nav-link' + (name === active ? ' active' : ''), 'aria-current': name === active ? 'page' : null }, s.title)));
  const loggedIn = Boolean(api.session.token());
  document.getElementById('sidebar').hidden = !loggedIn;
  document.getElementById('user-email').textContent = api.session.email();
}

function renderPendingBanner() {
  const banner = document.getElementById('pending');
  banner.hidden = !api.pending();
  if (banner.hidden) return;
  banner.replaceChildren('Có yêu cầu đang chờ kiểm tra kết quả. ',
    ui.button('Kiểm tra yêu cầu đang chờ', async () => {
      try { await api.retry(); ui.status('Yêu cầu đang chờ đã có kết quả.', 'ok'); show(); }
      catch (e) { ui.error(e); renderPendingBanner(); }
    }, 'small'));
}

let renderToken = 0;
async function show() {
  let name = current();
  if (!SCREENS[name].public && !api.session.token()) name = 'login';
  const screen = SCREENS[name];
  const mine = ++renderToken;
  document.title = screen.title + ' · Money Bot';
  document.getElementById('page-title').textContent = screen.title;
  renderNav(name);
  renderPendingBanner();
  const root = ui.h('div', { class: 'screen screen-' + name });
  document.getElementById('content').replaceChildren(root);
  try {
    const module = await screen.load();
    if (mine !== renderToken) return; // người dùng đã chuyển màn hình khác
    await module.render(root, createContext(name));
  } catch (e) {
    if (mine === renderToken) ui.error(e);
  }
}

api.onUnauthorized(() => navigate('login'));
window.addEventListener('hashchange', () => { ui.status(''); show(); });
document.getElementById('refresh').addEventListener('click', () => { ui.status(''); show(); });
show();
