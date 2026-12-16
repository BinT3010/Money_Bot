export async function render(root, ctx) {
  const { h, field, status, error } = ctx.ui;
  const settings = await ctx.api.config();
  const email = field('Email', { type: 'email', autocomplete: 'username', required: true, maxlength: 254 });
  const password = field('Mật khẩu', { type: 'password', autocomplete: 'current-password', required: true, maxlength: 128 });
  const login = h('button', { class: 'btn primary', type: 'submit', value: 'login' }, 'Đăng nhập');
  const register = settings.registration
    ? h('button', { class: 'btn', type: 'submit', value: 'register' }, 'Tạo tài khoản')
    : null;

  async function submit(event) {
    event.preventDefault();
    login.disabled = true;
    if (register) register.disabled = true;
    try {
      const operation = event.submitter?.value === 'register' ? 'register' : 'login';
      const result = await ctx.api.call('POST', '/auth/' + operation, {
        email: email.input.value.trim(), password: password.input.value,
      });
      ctx.api.session.save(result);
      password.input.value = '';
      status('');
      ctx.navigate('stats');
    } catch (problem) { error(problem); }
    finally {
      login.disabled = false;
      if (register) register.disabled = false;
    }
  }

  root.append(h('section', { class: 'login-panel card' },
    h('div', { class: 'login-brand' }, h('span', { class: 'brand-mark', 'aria-hidden': 'true' }, 'M'), 'Money Bot'),
    h('h1', {}, 'Đăng nhập'),
    h('p', { class: 'muted' }, settings.registration
      ? 'Theo dõi chi tiêu, ngân sách và hóa đơn của bạn.'
      : 'Dùng tài khoản Money Bot do người quản lý cung cấp.'),
    h('form', { onsubmit: submit }, email.field, password.field,
      h('div', { class: 'actions' }, login, register))));
}
