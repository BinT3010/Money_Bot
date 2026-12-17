import { themePicker } from '../theme.js';

export async function render(root, ctx) {
  const { h, card, field, action, formDialog, status } = ctx.ui;

  function ensureReady() {
    if (ctx.api.pending() || ctx.api.isBusy()) throw new Error('Còn yêu cầu đang chờ xử lý.');
  }

  async function changePassword() {
    ensureReady();
    const current = field('Mật khẩu hiện tại', { type: 'password', required: true, autocomplete: 'current-password' });
    const next = field('Mật khẩu mới', { type: 'password', required: true, minlength: 8, maxlength: 128, autocomplete: 'new-password' });
    if (!await formDialog('Đổi mật khẩu', h('div', {}, current.field, next.field))) return;
    await ctx.api.call('POST', '/auth/change-password', {
      old_password: current.input.value, new_password: next.input.value,
    });
    ctx.api.session.clear();
    ctx.navigate('login');
    status('Đã đổi mật khẩu.', 'ok');
  }

  async function logout() {
    ensureReady();
    await ctx.api.call('POST', '/auth/logout', {});
    ctx.api.session.clear();
    ctx.navigate('login');
  }

  root.append(
    card(h('h2', {}, 'Tài khoản đang đăng nhập'), h('p', { class: 'account-email' }, ctx.api.session.email()),
      h('div', { class: 'actions' }, action('Đổi mật khẩu', changePassword), action('Đăng xuất', logout, 'danger'))),
    card(themePicker(ctx)));
}
