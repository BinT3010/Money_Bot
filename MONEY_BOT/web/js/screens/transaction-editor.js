// Trình sửa giao dịch thủ công — CHỦ SỞ HỮU: Minh (feature/web-stats).
// Tham chiếu Android: TransactionEditor.java. Chỉ stats.js mở trình sửa này.
// API: POST /transactions, PUT /transactions/{id}, DELETE /transactions/{id}
//   body: {amount_vnd (số nguyên), description, category_id, date, merchant?}
//   merchant: bỏ qua/null = giữ nguyên, "" = xóa cửa hàng đã lưu.
// Xóa phải hỏi xác nhận bằng ctx.ui.confirmDialog. Xong thì gọi onDone() để vẽ lại.

export async function openTransactionEditor(ctx, row, onDone) {
  ctx.ui.status('Trình sửa giao dịch đang được xây dựng (Minh, feature/web-stats).', 'warn');
}
