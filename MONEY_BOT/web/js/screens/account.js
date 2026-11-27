// Màn hình "Tài khoản" — CHỦ SỞ HỮU: Duy (feature/web-auth).
// Tham chiếu Android: MONEY_BOT/android/.../AuthScreen.account()
// API (qua ctx.api.call, không có tiền tố /api):
//   POST /auth/logout
//   POST /auth/change-password {old_password, new_password}
// Quy tắc:
//   - Chặn đăng xuất khi ctx.api.pending() còn yêu cầu chờ.
//   - Đổi mật khẩu xong: ctx.api.session.clear() rồi ctx.navigate("login").
//   - Tiền là số nguyên VND; ngày yyyy-MM-dd; tháng yyyy-MM (ctx.month).
//   - CSS riêng ở css/screens/auth.css, tiền tố .screen-account.
//   - Không sửa app.js/api.js/ui.js/base.css/index.html; cần thay đổi chung thì báo Dũng.

export async function render(root, ctx) {
  root.append(ctx.ui.placeholder('Tài khoản', 'Duy', 'feature/web-auth'));
}
