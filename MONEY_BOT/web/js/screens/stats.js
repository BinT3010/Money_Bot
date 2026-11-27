// Màn hình "Tổng quan" — CHỦ SỞ HỮU: Minh (feature/web-stats).
// Tham chiếu Android: MONEY_BOT/android/.../StatsScreen.java
// API (qua ctx.api.call, không có tiền tố /api):
//   GET /summary?month=yyyy-MM
//   GET /summary/history?month=yyyy-MM&months=6
//   GET /transactions?month=yyyy-MM
// Quy tắc:
//   - Tổng, theo danh mục, cảnh báo: lấy nguyên từ API, KHÔNG tự cộng lại ở trình duyệt.
//   - Biểu đồ vẽ bằng SVG/canvas thuần, không thêm thư viện.
//   - Sửa/xóa/thêm giao dịch chỉ qua transaction-editor.js.
//   - Tiền là số nguyên VND; ngày yyyy-MM-dd; tháng yyyy-MM (ctx.month).
//   - CSS riêng ở css/screens/stats.css, tiền tố .screen-stats.
//   - Không sửa app.js/api.js/ui.js/base.css/index.html; cần thay đổi chung thì báo Dũng.

export async function render(root, ctx) {
  root.append(ctx.ui.placeholder('Tổng quan', 'Minh', 'feature/web-stats'));
}
