# Money Bot — Python + Java

Ứng dụng quản lý chi tiêu: Chat tiếng Việt, phân loại sáu danh mục, SQLite dùng chung, thống kê, ngân sách/cảnh báo, hóa đơn theo kỳ và OCR ảnh/PDF. Android viết bằng **Java**; server viết bằng **Python**. Không còn Kotlin hoặc dữ liệu tài chính giả lập trong ứng dụng này.

## Chạy bản source sau khi tải về

Bản nộp không kèm môi trường cài đặt. Cài Python **3.12 x64** (hoặc cài `uv`, script sẽ tự tải Python 3.12), mở **thư mục MONEY_BOT** trong VS Code, rồi chạy lần lượt trong Terminal PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\SETUP.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\START.ps1
```

Giữ terminal chạy. Kiểm tra `http://127.0.0.1:8080/api/health`; tài liệu API tương tác ở `http://127.0.0.1:8080/docs`.

**Mở app Android:** cài `dist/MoneyBot-debug.apk` lên máy Android 8 trở lên hoặc emulator. Đây là APK debug phục vụ chạy thử, không phải bản phát hành Play Store.

- Emulator Android Studio: địa chỉ API `http://10.0.2.2:8080/api`.
- Điện thoại thật: cùng mạng LAN với máy tính; chạy `ipconfig` lấy IPv4 của Wi-Fi/Ethernet rồi nhập `http://IP_MAY_TINH:8080/api`. Nếu Windows Firewall hỏi, chỉ cho phép trên mạng riêng bạn tin cậy. Không dùng địa chỉ 127.0.0.1 trên điện thoại để gọi máy tính.
- Bấm **Tạo tài khoản**, nhập email và mật khẩu có chữ/số, tối thiểu 8 ký tự. Không có tài khoản/mật khẩu demo cài sẵn, không cần email xác minh.
- Nhập `ăn trưa 45k` → kiểm tra bản nháp → **Xác nhận lưu** → tab **Thống kê**.
- Gửi cùng yêu cầu hai lần hoặc mở lại app: hệ thống dùng khóa chống lặp; nếu mất mạng bấm **Kiểm tra yêu cầu đang chờ**. Không xóa dữ liệu app khi còn yêu cầu chưa rõ kết quả.

Lần đầu trên máy khác:

1. Cài Python **3.12 x64** hoặc `uv`. Không dùng 3.13+: thư viện OCR `rapidocr-onnxruntime` chưa hỗ trợ.
2. Chạy `powershell -ExecutionPolicy Bypass -File .\scripts\SETUP.ps1`.
3. Chạy `START.ps1` như trên. Internet cần cho cài thư viện; Chat/phân loại/OCR sau cài chạy cục bộ, không cần khóa API AI.

### Demo nhiều máy Android trên Wi-Fi

Cài [MoneyBot-debug.apk](dist/MoneyBot-debug.apk) trên điện thoại Android 8 trở
lên. Điện thoại và máy chủ cần cùng mạng Wi-Fi hoặc LAN. Trên màn hình đăng
nhập, đặt **Địa chỉ API** thành `http://<IP-máy-chủ>:8080/api`. APK demo được
điền sẵn `http://192.168.1.146:8080/api` cho máy chủ trình diễn hiện tại. Nếu IP
thay đổi, sửa ô này trước khi tạo tài khoản thử.

Để tự chạy máy chủ demo, mở thư mục `MONEY_BOT` và dùng môi trường Python 3.12
đã cài `backend/requirements.txt`. Ví dụ, nếu IP LAN của máy chạy là
`192.168.1.146`:

```sh
python scripts/DEMO.py --host 192.168.1.146 --port 8080
```

Công cụ lưu tài khoản và khoản chi thử trong `~/.moneybot-demo` theo mặc định.
Máy chủ demo dùng HTTP trên mạng riêng. Dùng tài khoản thử và hóa đơn giả lập.
Kiểm tra kết nối bằng cách mở `http://<IP-máy-chủ>:8080/api/health` trên điện thoại.

Để build APK cho một máy chủ khác, chạy lệnh sau trong `MONEY_BOT/android` với
JDK và SDK theo phần build. Bỏ tham số `moneybotApiBase` để dùng địa chỉ mặc định
của emulator.

```sh
sh gradlew assembleDebug -PmoneybotApiBase=http://192.168.1.146:8080/api
```

APK nằm ở `app/build/outputs/apk/debug/app-debug.apk`. Cài APK, tạo một tài khoản
thử, bấm **Quét** và chọn ảnh hóa đơn giả lập trong [examples](examples).

## Dùng các chức năng

| Màn hình | Cách sử dụng |
|---|---|
| Chat | Ghi chi, hỏi tổng chi theo tháng, tạo lịch hóa đơn, xem đến hạn. Thiếu trường sẽ hỏi lại; có thể sửa/hủy. |
| Quét hóa đơn trong Chat | Bấm **Quét** để chụp ảnh, chọn PNG/JPEG/WEBP từ thư viện hoặc chọn PDF (tối đa 10 MB, PDF tối đa 5 trang). Máy chủ đọc hóa đơn và tạo bản nháp. Bấm **Xem văn bản OCR** để xem hoặc sao chép kết quả. Kiểm tra tổng tiền, ngày và danh mục rồi xác nhận để lưu khoản chi. |
| Nhập giọng nói | Dùng dịch vụ nhận giọng nói có trên thiết bị Android; nếu máy không hỗ trợ, nhập bàn phím. Dịch vụ của thiết bị có thể cần mạng. |
| Thống kê | Xem theo tháng, tổng tiền và phân bố sáu danh mục kèm câu cảnh báo của server; biểu đồ cột và bảng 6 tháng gần nhất (tổng, số giao dịch, chi theo danh mục) lấy từ `/api/summary/history`; thêm/sửa/xóa khoản chi rồi màn hình tự làm mới. Khoản đã liên kết hóa đơn được khóa sửa/xóa để giữ nhất quán. |
| Ngân sách | Lưu ngân sách tổng, hạn mức từng danh mục, mốc cảnh báo 1–99%. Để trống hạn mức khác với đặt 0. Trạng thái từng danh mục (chưa đặt, trong hạn mức, sắp đạt theo mốc, đúng 100%, vượt) và câu thông báo lấy nguyên từ server. Đề xuất lấy ba tháng trước, hiển thị căn cứ (bảng lịch sử, trung bình, A, B, hệ số B/A, phần chưa phân bổ hoặc dữ liệu còn thiếu), chỉ điền vào ô và cần xác nhận lưu. |
| Hóa đơn | Tạo, sửa, ngừng và tiếp tục lịch hằng tháng; xem các kỳ nợ cũ/hiện tại (50 kỳ mỗi trang, mặc định 12 tháng kỳ đã trả, có nút xem toàn bộ lịch sử); xác nhận trả với số tiền thực trả hoặc liên kết khoản chi Hóa đơn tiện ích đã ghi (không ghi chi lần hai). Đối chiếu hiển thị cửa sổ, từng kỳ đang xét, ngân sách tổng/đã chi/còn lại, thiếu thông tin, và các kỳ tháng trước/tháng sau không cộng vào. Ngày 31 được kẹp cuối tháng ngắn. |
| Tài khoản | Đổi mật khẩu và đăng xuất. Đổi mật khẩu làm hết hạn các phiên hiện có. |

Ví dụ Chat: `ăn trưa 45k`, `tổng chi tháng 11/2026`, `tạo hóa đơn tiền mạng 200k ngày 15 hàng tháng từ tháng 11/2026`, `xem hóa đơn đến hạn`. Chat hỗ trợ bốn ý định cụ thể, không phải chatbot hỏi đáp mọi chủ đề.

Nhắc hạn 3 ngày/1 ngày/đúng hạn được hiển thị trong tab Hóa đơn khi mở hoặc làm mới; **không chạy thông báo nền khi đóng app**. Đối chiếu nghĩa vụ trong tháng là ngân sách còn lại, không phải số dư ngân hàng. Các kỳ nợ tháng trước được giữ và hiển thị riêng.

## Cấu trúc

```text
backend/
  app.py                 entrypoint tương thích (uvicorn app:app)
  moneybot/              implementation chính: app, routes, finance, budget, bills, money_chat
  auth.py                tài khoản, token, băm mật khẩu
  finance.py             import tương thích; code chính trong moneybot/
  classification.py      adapter dùng bộ phân loại của nhóm
  classifier.py          bộ từ khóa của Cường, đã hợp nhất đường sử dụng
  ocr.py                 OCR ONNX cục bộ, PDF và trích trường
  money_chat/            engine/parser/model của Duy được tái sử dụng
  tests/                 regression + kiểm thử API/OCR/tính nhất quán
android/                 ứng dụng Java và Gradle wrapper
scripts/                 cài đặt, chạy, build, kiểm thử, đóng gói
examples/                hóa đơn giả lập có nhãn để thử OCR
dist/MoneyBot-debug.apk  APK sau build
```

Dữ liệu phát sinh nằm tại `backend/data/`. Mỗi tài khoản có một DB tài chính, các mô-đun của tài khoản đó dùng cùng DB; `accounts.sqlite3` quản lý đăng nhập. Không commit thư mục này. Sao lưu khi đã dừng server. Không tự nhập dữ liệu từ các bản mock hoặc SQLite cũ vì không biết thuộc tài khoản nào; code cũ trong TDTT được giữ nguyên.

## Build và kiểm thử

Để build từ bản nộp: cài JDK 17 và Android SDK theo hướng dẫn ngay dưới. Bản nộp không kèm `.tools/` hoặc `.venv/`. Sau khi cấu hình môi trường, chạy:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\BUILD_ANDROID.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\TEST.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\TEST.ps1 -IncludeAndroid
```

Máy khác: cài **JDK 17**, Android SDK **Platform 35**, **Build Tools 34.0.0** qua Android Studio, đặt `JAVA_HOME`/`ANDROID_HOME`. Hoặc mở thư mục `android` bằng Android Studio, chọn Gradle JDK 17. Gradle wrapper 8.9 và plugin Android 8.7.3 đã được cố định. Nguồn tương thích: [Android Gradle Plugin 8.7](https://developer.android.com/build/releases/agp-8-7-0-release-notes).

`TEST.ps1 -IncludeAndroid` mở một server kiểm thử riêng tại cổng 18080 và database tạm, chạy client Java thực vào Python bằng Robolectric rồi dừng server. Đây không phải kiểm thử trên điện thoại thật. Kết quả nằm trong `android/app/build/reports/tests/testDebugUnitTest/`.

Kiểm chứng ngày 12/11/2026: **63 kiểm thử Python và 5 kiểm thử Java tích hợp đạt**; `assembleDebug` và `lintDebug` thành công. Bao gồm OCR ảnh/PDF, client Java gửi ảnh tới Python, thao tác giao diện Chat/ngân sách/tạo và trả hóa đơn, chống gửi lặp và tách dữ liệu tài khoản. Android lint còn cảnh báo không chặn build (ví dụ chuỗi tiếng Việt chưa tách resource đa ngôn ngữ); Python có cảnh báo deprecation của thư viện TestClient. Chưa kiểm thử trên điện thoại vật lý.

## Giới hạn cần hiểu đúng

- OCR đã có nhận dạng thật, nhưng không cam kết độ chính xác trên mọi hóa đơn; mô hình mặc định tốt hơn với chữ Latin không dấu và số. Có nhiều tổng tiền/ngày hoặc đọc không rõ thì yêu cầu sửa. Không có tự chuyển đổi ngoại tệ.
- Đề xuất ngân sách giả định dữ liệu ba tháng trước được nhập đầy đủ; lịch sử chưa đủ thì yêu cầu nhập tay. Tổng đề xuất không vượt ngân sách.
- HTTP được bật cho demo LAN. Khi triển khai Internet phải đặt reverse proxy HTTPS và cấu hình vận hành phù hợp; bản này không tự công khai lên Internet.
- Không có luồng quên mật khẩu gửi email giả. Tài khoản thật hỗ trợ đăng ký/đăng nhập/đổi mật khẩu/đăng xuất; email reset chưa thuộc luồng demo M1–M8 này.
- Android Java giữ các luồng nghiệp vụ của FE nhưng giao diện native đã được viết lại, không sao chép nguyên giao diện Jetpack Compose.

## Thử phân loại từng mặt hàng bằng LLM bên ngoài

Chạy công cụ trong `MONEY_BOT/backend` với môi trường Python của dự án. Cấu hình
URL đầy đủ của API tương thích Chat Completions, mã mô hình và đường dẫn đến tệp
khóa nằm bên ngoài repo. `MONEY_CHAT_AI_KEY_FILE` được ưu tiên hơn biến khóa cũ
`MONEY_CHAT_AI_KEY`. Trên Linux, đặt quyền đọc riêng cho tài khoản chạy công cụ
bằng `chmod 600 /path/outside/repo/llm-api`.

Ví dụ với cổng API của FIT HCMUS và mô hình Qwen3.6-27B.

```sh
export MONEY_CHAT_AI_URL=https://api-fit.hcmus.edu.vn/v1/chat/completions
export MONEY_CHAT_AI_MODEL=Qwen3.6-27B
export MONEY_CHAT_AI_KEY_FILE=/path/outside/repo/llm-api
python -m moneybot.receipt_ai --check
printf '%s\n' 'BÁNH MÌ 25.000' 'NƯỚC RỬA CHÉN 41.500' | python -m moneybot.receipt_ai
```

`--check` gửi một câu kiểm thử giả lập. Lệnh phân loại gửi đoạn OCR nhập qua
stdin tới URL đã cấu hình và in gợi ý JSON để kiểm tra. Sử dụng mẫu giả lập hoặc
đã ẩn dữ liệu cá nhân khi thử. Android vẫn gửi hóa đơn đến FastAPI theo luồng
OCR hiện có. Chương trình gửi khóa tới URL đã cấu hình bằng Bearer header và từ
chối chuyển hướng HTTP. FIT HCMUS phục vụ giao diện chat tại
`ai-fit.hcmus.edu.vn` và cổng API tại `api-fit.hcmus.edu.vn`.

## Nguồn tái sử dụng

Dựa trên [Money_Bot commit 577f763f9c04c1a470a7900efe8323cda0868e9d](https://github.com/BinT3010/Money_Bot/tree/577f763f9c04c1a470a7900efe8323cda0868e9d): tái sử dụng Chat Python, parser/validation/idempotency, bộ phân loại và kiểm thử; giữ các luồng FE Chat/Stats/Budget/Bills/Auth và tài nguyên mascot. Logic phân loại/ngân sách/hóa đơn trước đây tách riêng trong Kotlin đã chuyển về backend chung. README này hướng dẫn chạy source, không phải báo cáo học phần hoặc slide.

## Refactor kiến trúc

Backend chính nằm trong package `moneybot`; các import cũ được giữ tương thích.
Java tách AuthScreen, ChatScreen, StatsScreen, BudgetScreen, BillsScreen và UiHelpers;
MainActivity giữ lifecycle/điều hướng/chọn file. ApiClient giữ giao diện công khai;
HttpExecutor xử lý HTTP tuần tự. Hợp đồng API và dữ liệu lưu không đổi.
APK có sẵn là artifact trước refactor; phải build và kiểm thử lại trước khi phân phối.
