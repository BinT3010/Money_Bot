import * as api from './api.js';
import * as ui from './ui.js';
import { applyTheme } from './theme.js';

const SCREENS = {
  chat: { title: 'Thêm khoản chi', short: 'Thêm chi', icon: '+', load: () => import('./screens/chat.js') },
  stats: { title: 'Tổng quan', short: 'Thống kê', icon: '▦', load: () => import('./screens/stats.js') },
  budget: { title: 'Ngân sách', icon: '◫', load: () => import('./screens/budget.js') },
  bills: { title: 'Hóa đơn định kỳ', short: 'Hóa đơn', icon: '≡', load: () => import('./screens/bills.js') },
  account: { title: 'Tài khoản', icon: '○', load: () => import('./screens/account.js') },
  login: { title: 'Đăng nhập', load: () => import('./screens/auth.js') },
};

const navLinks = Object.entries(SCREENS).filter(([name]) => name !== 'login').map(([name, screen]) =>
  ui.h('a', { href: '#/' + name, class: 'nav-link', dataset: { screen: name } },
    ui.h('span', { class: 'nav-icon', 'aria-hidden': 'true' }, screen.icon),
    ui.h('span', { class: 'nav-label' }, screen.title),
    screen.short && ui.h('span', { class: 'nav-short' }, screen.short)));
document.getElementById('nav').replaceChildren(...navLinks);

const monthKey = 'moneybot.web.month';
let month = sessionStorage.getItem(monthKey) || ui.currentMonth();
let receipt;
let renderToken = 0;
let appearanceToken;
let appearance;

function loadAppearance(token) {
  if (appearanceToken !== token) {
    appearanceToken = token;
    applyTheme();
    appearance = token ? api.call('GET', '/auth/appearance').then(({ theme }) => {
      if (token === api.session.token()) applyTheme(theme);
    }).catch(() => {
      // Keep the default on transient failures and retry on the next render.
      if (token === appearanceToken) appearanceToken = undefined;
    }) : undefined;
  }
  return appearance;
}

function createContext() {
  return {
    api, ui, navigate,
    get month() { return month; },
    setMonth(value) {
      month = value;
      sessionStorage.setItem(monthKey, value);
    },
    refresh: show,
    pendingStatus: renderPendingBanner,
    rememberReceipt(result) {
      if (result?.ocr_text && result.draft?.id) {
        receipt = { owner: api.session.email(), id: result.draft.id, text: result.ocr_text };
      }
    },
    receiptText(draft) {
      return receipt?.owner === api.session.email() && receipt?.id === draft?.id ? receipt.text : '';
    },
  };
}

function navigate(name) {
  if (location.hash === '#/' + name) show();
  else location.hash = '#/' + name;
}

function current() {
  const name = location.hash.replace(/^#\/?/, '');
  return Object.hasOwn(SCREENS, name) && name !== 'login' ? name : 'stats';
}

function renderNav(active, signedIn) {
  for (const link of navLinks) {
    if (link.dataset.screen === active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  document.getElementById('sidebar').hidden = !signedIn;
  document.getElementById('topbar').hidden = !signedIn;
  document.getElementById('user-email').textContent = api.session.email();
  document.body.classList.toggle('signed-out', !signedIn);
}

function renderPendingBanner() {
  const banner = document.getElementById('pending');
  banner.hidden = !api.pending();
  if (banner.hidden) return;
  banner.replaceChildren(
    ui.h('span', {}, 'Có yêu cầu đang chờ kiểm tra kết quả.'),
    ui.button('Thử lại yêu cầu', async event => {
      event.currentTarget.disabled = true;
      try {
        createContext().rememberReceipt(await api.retry());
        ui.status('Yêu cầu đang chờ đã có kết quả.', 'ok');
        await show();
      } catch (error) {
        ui.error(error);
        renderPendingBanner();
      }
    }, 'small'),
  );
}

async function show() {
  const token = api.session.token();
  const signedIn = Boolean(token);
  const name = signedIn ? current() : 'login';
  const screen = SCREENS[name];
  const mine = ++renderToken;
  document.title = screen.title + ' · Money Bot';
  document.getElementById('page-title').textContent = screen.title;
  renderNav(name, signedIn);
  renderPendingBanner();
  const root = ui.h('div', { class: 'screen screen-' + name });
  document.getElementById('content').replaceChildren(root);
  try {
    const loadingAppearance = loadAppearance(token);
    if (signedIn) {
      await Promise.all([api.restorePending(), loadingAppearance]);
      if (mine !== renderToken) return;
      renderPendingBanner();
    }
    const module = await screen.load();
    if (mine === renderToken) await module.render(root, createContext());
  } catch (error) {
    if (mine === renderToken) ui.error(error);
  }
}

api.onUnauthorized(() => { receipt = null; navigate('login'); });
window.addEventListener('hashchange', () => { ui.status(''); show(); });
document.getElementById('refresh').addEventListener('click', () => { ui.status(''); show(); });
show();
