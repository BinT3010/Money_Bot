// Màn hình "Đăng nhập" — CHỦ SỞ HỮU: Duy (feature/web-auth).
// Tham chiếu Android: MONEY_BOT/android/.../AuthScreen.login()
// API (qua ctx.api.call, không có tiền tố /api):
//   POST /auth/login    {email, password} -> {token, email}
//   POST /auth/register {email, password} -> {token, email}
// Bản tối thiểu do nền tảng cung cấp để cả nhóm đăng nhập được khi thử màn hình của mình.
// Duy hoàn thiện: kiểm tra dữ liệu nhập, trạng thái đang gửi, thông báo lỗi rõ, Enter để gửi...
// CSS riêng ở css/screens/auth.css, tiền tố .screen-login.

export async function render(root, ctx) {
  const { h, field, button, card, status, error } = ctx.ui;
  const email = field('Email', { type: 'email', autocomplete: 'username' });
  const password = field('Mật khẩu', { type: 'password', autocomplete: 'current-password' });

  async function submit(operation) {
    try {
      status('Đang kết nối…');
      const result = await ctx.api.call('POST', '/auth/' + operation,
        { email: email.input.value.trim(), password: password.input.value });
      ctx.api.session.save(result);
      status('');
      ctx.navigate('chat');
    } catch (e) { error(e); }
  }

  root.append(card(
    h('h2', {}, 'Đăng nhập để dùng dữ liệu riêng của bạn'),
    email.field, password.field,
    h('div', { class: 'actions' },
      button('Đăng nhập', () => submit('login'), 'primary'),
      button('Tạo tài khoản', () => submit('register')))));
}
