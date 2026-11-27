// Màn hình "Ngân sách" — CHỦ SỞ HỮU: Cường (feature/web-budget).
// Tham chiếu Android: MONEY_BOT/android/.../BudgetScreen.java
// API (qua ctx.api.call, không có tiền tố /api):
//   GET /budgets/{month}
//   PUT /budgets/{month} {total, threshold, limits}
//   GET /budgets/{month}/suggestions
//   GET /summary?month=yyyy-MM (trạng thái từng danh mục)
// Quy tắc:
//   - Gợi ý chỉ là bản xem trước, chỉ lưu khi bấm xác nhận.
//   - Chưa có hạn mức: điền sẵn (không lưu) 20% cho 5 danh mục chính, Khác 0%.
//   - Backend từ chối tổng hạn mức > tổng ngân sách; web chỉ báo trước.
//   - Tiền là số nguyên VND; ngày yyyy-MM-dd; tháng yyyy-MM (ctx.month).
//   - CSS riêng ở css/screens/budget.css, tiền tố .screen-budget.
//   - Không sửa app.js/api.js/ui.js/base.css/index.html; cần thay đổi chung thì báo Dũng.

export async function render(root, ctx) {
  root.append(ctx.ui.placeholder('Ngân sách', 'Cường', 'feature/web-budget'));
}
