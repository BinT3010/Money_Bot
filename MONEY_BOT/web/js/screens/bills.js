// Màn hình "Hóa đơn định kỳ" — CHỦ SỞ HỮU: Nguyên (feature/web-bills).
// Tham chiếu Android: MONEY_BOT/android/.../BillsScreen.java
// API (qua ctx.api.call, không có tiền tố /api):
//   GET    /bills?limit=&offset=&history=
//   POST   /bills  (tạo lịch)
//   PUT    /bills/{id}  (sửa / tạm dừng / tiếp tục)
//   DELETE /bills/{id}?end_month=yyyy-MM (dừng lịch)
//   POST   /bills/{id}/pay  (thanh toán, số tiền thực trả, liên kết giao dịch có sẵn)
//   GET    /transactions?month=yyyy-MM (chọn giao dịch để liên kết)
// Quy tắc:
//   - Nhắc hạn hiển thị khi mở/làm mới, không hứa thông báo nền.
//   - Liên kết khoản đã chi, không tạo khoản chi trùng.
//   - Tiền là số nguyên VND; ngày yyyy-MM-dd; tháng yyyy-MM (ctx.month).
//   - CSS riêng ở css/screens/bills.css, tiền tố .screen-bills.
//   - Không sửa app.js/api.js/ui.js/base.css/index.html; cần thay đổi chung thì báo Dũng.

export async function render(root, ctx) {
  root.append(ctx.ui.placeholder('Hóa đơn định kỳ', 'Nguyên', 'feature/web-bills'));
}
