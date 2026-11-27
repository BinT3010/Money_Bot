# Web PC: phân công theo màn hình

Client web PC là HTML/CSS/JavaScript thuần (ES module, không build, không thêm
thư viện) trong `MONEY_BOT/web/`. Backend FastAPI phục vụ nó ở `/web/`, cùng
origin với `/api`, nên không cần CORS. Web chỉ hiển thị, nhập liệu và gửi yêu cầu.
Mọi tổng, phân loại, cảnh báo, gợi ý và ghi dữ liệu vẫn do backend quyết định.
Quy tắc trong AGENTS.md vẫn áp dụng: VND nguyên, `yyyy-MM-dd`, `yyyy-MM`,
Asia/Ho_Chi_Minh, sáu mã danh mục, xác nhận trước khi ghi, idempotency.

Chạy thử: từ `MONEY_BOT/backend`, đặt `MONEYBOT_DATA` sang một thư mục tạm rồi chạy
`python -m uvicorn moneybot.app:app --port 8081`. Mở `http://127.0.0.1:8081/web/`.

## Nhánh và quyền sở hữu file

Mọi nhánh màn hình được tạo từ `feature/web-foundation`. Mỗi người **chỉ sửa
file trong cột của mình**. Khung đã đăng ký sẵn mọi màn hình trong `app.js` và
`index.html`, nên không ai cần sửa file chung, và các nhánh không đụng nhau.

| Người | Nhánh | Màn hình | File được sửa (chỉ người này) |
|---|---|---|---|
| Dũng (trưởng nhóm, integrator) | `feature/web-foundation` | Khung, điều hướng, API client | `MONEY_BOT/web/index.html`, `web/js/app.js`, `web/js/api.js`, `web/js/ui.js`, `web/css/base.css`, `backend/moneybot/app.py` (mount `/web`), `backend/tests/test_web_static.py`, `docs/WEB_TASKS.md`, `docs/progress/web-foundation.md` |
| Duy | `feature/web-auth` | Đăng nhập, Tài khoản | `web/js/screens/auth.js`, `web/js/screens/account.js`, `web/css/screens/auth.css`, `backend/tests/test_web_auth.py`, `docs/progress/web-auth.md` |
| Phúc | `feature/web-chat` | Thêm khoản chi (chat + hóa đơn OCR) | `web/js/screens/chat.js`, `web/css/screens/chat.css`, `backend/tests/test_web_chat.py`, `docs/progress/web-chat.md` |
| Minh | `feature/web-stats` | Tổng quan + sửa giao dịch | `web/js/screens/stats.js`, `web/js/screens/transaction-editor.js`, `web/css/screens/stats.css`, `backend/tests/test_web_stats.py`, `docs/progress/web-stats.md` |
| Cường | `feature/web-budget` | Ngân sách | `web/js/screens/budget.js`, `web/css/screens/budget.css`, `backend/tests/test_web_budget.py`, `docs/progress/web-budget.md` |
| Nguyên | `feature/web-bills` | Hóa đơn định kỳ | `web/js/screens/bills.js`, `web/css/screens/bills.css`, `backend/tests/test_web_bills.py`, `docs/progress/web-bills.md` |

Đường dẫn `web/...` và `backend/...` nằm trong `MONEY_BOT/`. Mỗi file màn hình có
sẵn phần đầu ghi chủ sở hữu, endpoint cần dùng, màn hình Android tham chiếu và quy tắc.

### Luật chống conflict

1. Không sửa file của người khác, kể cả `app.js`, `api.js`, `ui.js`, `base.css`,
   `index.html`. Cần helper hoặc thay đổi chung thì nhắn Dũng. Dũng làm một commit
   nhỏ trên `feature/web-foundation`, đưa vào staging; bạn merge staging vào nhánh mình
   (`git merge origin/staging`, không rebase, không force-push).
2. CSS chỉ ở file màn hình của mình. Mọi selector bắt đầu bằng `.screen-<tên>`
   (`.screen-chat`, `.screen-stats`...). Dùng biến màu `--brand`, `--danger`...
   trong `base.css`, không tự đặt bảng màu mới.
3. Gọi API chỉ qua `ctx.api.call/upload/retry`, không `fetch` trực tiếp, không lưu
   dữ liệu tài chính vào `localStorage` (test `test_web_static.py` kiểm tra điều này).
4. Không đổi API backend, schema, route hay dependency. Thiếu dữ liệu thì báo Dũng
   để nhóm quyết định.
5. Test của bạn ở file `test_web_<tên>.py` riêng, không sửa test chung.
6. Chat web dùng phiên `web` (`/chat/web`), tách biệt với phiên `android`.

### Hợp đồng màn hình

```js
export async function render(root, ctx) { /* vẽ vào root */ }
// ctx.api: call(method, path, body), upload(path, file), retry(), pending(), session
// ctx.ui:  h, field, categorySelect, button, card, money, parseAmount, today,
//          currentMonth, shiftMonth, monthLabel, categoryLabel, alertLabel,
//          status, error, confirmDialog, formDialog
// ctx.month / ctx.setMonth(m) / ctx.navigate(name) / ctx.refresh()
```

## Commit hợp lệ

Mỗi người có **ít nhất 3 commit hợp lệ** trên nhánh của mình. Một commit hợp lệ:

- được tạo bằng tài khoản Git/GitHub của chính người đó (`git config user.name` và
  `user.email` khớp với GitHub), không phải merge commit;
- chỉ chứa file trong cột sở hữu của người đó, và là một thay đổi có nghĩa
  (không phải commit rỗng, chỉ đổi định dạng hay chỉ đổi khoảng trắng);
- có message mô tả rõ việc đã làm (ví dụ `Render monthly summary cards on web stats`);
- khi commit, `python -m pytest -q` trong `MONEY_BOT/backend` vẫn pass, và màn hình mở
  được trên trình duyệt không có lỗi console;
- không chứa mật khẩu, token, database hay dữ liệu cá nhân thật.

## Việc cụ thể từng người

### Dũng: `feature/web-foundation` (trưởng nhóm, integrator)
1. Phục vụ `MONEY_BOT/web` tại `/web` cùng origin, có test (`test_web_static.py`). Đã xong.
2. Khung web: điều hướng, phiên, API client giữ yêu cầu chờ và idempotency-key giống
   Android, helper hiển thị, file khung cho từng màn hình. Đã xong.
3. Tài liệu phân công (file này) và hướng dẫn chạy. Đã xong.
4. Sau đó: mở PR `feature/web-foundation` vào staging trước tiên, rồi review và tích hợp
   PR của từng màn hình theo thứ tự, xử lý yêu cầu thay đổi file chung.

### Duy: `feature/web-auth`
1. Đăng nhập/đăng ký đầy đủ: kiểm tra email/mật khẩu trống, khóa nút khi đang gửi,
   Enter để gửi, hiện lỗi từ server (sai mật khẩu, khóa đăng nhập).
2. Màn hình Tài khoản: email, nút Đăng xuất (`POST /auth/logout`), chặn khi còn yêu
   cầu chờ; ghi chú dữ liệu lưu trên máy chủ, nhắc hạn chỉ khi mở/làm mới.
3. Đổi mật khẩu (`POST /auth/change-password`) qua `formDialog`, xong thì xóa phiên và
   về đăng nhập; `test_web_auth.py` cho đăng ký, đăng nhập, đăng xuất và đổi mật khẩu
   (token cũ hết hiệu lực).

### Phúc: `feature/web-chat`
1. Khung chat: tải `GET /chat/web`, hiện lịch sử tin nhắn, ô nhập và gửi
   (`POST /chat/web`), hiện overview tháng do server trả về.
2. Bản nháp khoản chi: form sửa số tiền, mô tả, cửa hàng, danh mục, ngày; nút Xác nhận
   và Hủy. Không ghi gì trước khi xác nhận.
3. Tải ảnh/PDF hóa đơn (`ctx.api.upload('/chat/web/receipt', file)`, kéo-thả hoặc chọn
   file) thành bản nháp để kiểm tra; `test_web_chat.py` cho phiên `web`: nháp, sửa,
   hủy không ghi, xác nhận ghi đúng một lần, phiên `web` tách khỏi `android`.

### Minh: `feature/web-stats`
1. Thẻ tổng quan tháng: chọn tháng (`ctx.setMonth`), tổng chi, còn lại, theo danh mục,
   nhãn cảnh báo, tất cả từ `GET /summary`.
2. Biểu đồ 6 tháng (SVG thuần) và bảng lịch sử từ `GET /summary/history`, danh sách
   giao dịch từ `GET /transactions`.
3. `transaction-editor.js`: thêm, sửa, xóa giao dịch (có xác nhận xóa, merchant rỗng là
   xóa), vẽ lại sau khi lưu; `test_web_stats.py` kiểm tra summary/history sau khi sửa/xóa.

### Cường: `feature/web-budget`
1. Tải và hiện ngân sách tháng (`GET /budgets/{month}`): tổng, ngưỡng cảnh báo, hạn mức
   từng danh mục; chưa có hạn mức thì điền sẵn 20% cho 5 danh mục và Khác 0%, chưa lưu.
2. Thanh trượt/ô nhập hạn mức, tóm tắt phân bổ, lưu bằng `PUT /budgets/{month}` sau khi
   xác nhận; hiện trạng thái từng danh mục từ `GET /summary`.
3. Gợi ý từ 3 tháng trước (`GET /budgets/{month}/suggestions`) kèm cơ sở tính, chỉ áp
   vào form, lưu khi xác nhận; `test_web_budget.py` cho lưu, từ chối khi vượt tổng, gợi ý.

### Nguyên: `feature/web-bills`
1. Danh sách lịch hóa đơn có phân trang (`GET /bills?limit&offset&history`), trạng thái,
   nhắc hạn và cửa sổ nghĩa vụ do server trả về.
2. Tạo/sửa/tạm dừng/tiếp tục/dừng lịch (`POST/PUT/DELETE /bills`) bằng form có xác nhận.
3. Thanh toán (`POST /bills/{id}/pay`): số tiền thực trả, liên kết giao dịch có sẵn từ
   `GET /transactions` để không chi trùng; `test_web_bills.py` cho tạo, thanh toán,
   liên kết, lịch sử.

## Quy trình mỗi người

```sh
git fetch origin
git switch feature/web-<tên>          # nhánh đã được tạo sẵn
git config user.name  "<tên GitHub>"  # để commit được tính cho đúng người
git config user.email "<email GitHub>"
# làm việc, chỉ sửa file của mình, chạy pytest và mở /web/ để thử
git add <file của mình>
git commit -m "<mô tả rõ>"
git push
```

Khi xong 3 commit: ghi `docs/progress/web-<tên>.md` (đã làm, lệnh test đã chạy, kết quả
thật, việc còn lại), mở PR vào `staging`, ghi SHA của nhánh và SHA staging. Người khác
review, không tự duyệt. Dũng tích hợp lần lượt: foundation, auth, chat, stats, budget, bills.
Main chỉ nhận thay đổi khi trưởng nhóm duyệt cuối.
