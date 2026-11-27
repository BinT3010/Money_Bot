// Màn hình "Thêm khoản chi" — CHỦ SỞ HỮU: Phúc (feature/web-chat).
// Tham chiếu Android: MONEY_BOT/android/.../ChatScreen.java (+ upload trong MainActivity.java)
// API (qua ctx.api.call, không có tiền tố /api):
//   GET  /chat/web                  -> trạng thái hội thoại + bản nháp + overview
//   POST /chat/web {action...}       -> gửi tin nhắn / sửa nháp / xác nhận / hủy
//   POST /chat/web/receipt (multipart "file") -> OCR ảnh/PDF thành bản nháp (ctx.api.upload)
// Quy tắc:
//   - Không ghi gì trước khi người dùng bấm xác nhận; bản nháp lấy từ server.
//   - Sửa được số tiền, mô tả, cửa hàng (merchant), danh mục, ngày trước khi xác nhận.
//   - merchant và mô tả là hai trường khác nhau.
//   - Tiền là số nguyên VND; ngày yyyy-MM-dd; tháng yyyy-MM (ctx.month).
//   - CSS riêng ở css/screens/chat.css, tiền tố .screen-chat.
//   - Không sửa app.js/api.js/ui.js/base.css/index.html; cần thay đổi chung thì báo Dũng.

export async function render(root, ctx) {
  root.append(ctx.ui.placeholder('Thêm khoản chi', 'Phúc', 'feature/web-chat'));
}
