# Money Bot

Money Bot là trợ lý quản lý chi tiêu cá nhân của **Nhóm 4**, môn **CSC10014 – Computational Thinking**. Ứng dụng Android ghi chi bằng văn bản, biểu mẫu, ảnh hóa đơn hoặc thông báo MoMo. Máy chủ Python xử lý dữ liệu, tổng hợp chi tiêu theo danh mục, theo dõi ngân sách và nhắc hạn hóa đơn.

## Thành viên nhóm

| Họ và tên | Vai trò trong nhóm |
| --- | --- |
| Nguyễn Phạm Trung Dũng | Trưởng nhóm |
| Đỗ Nhật Minh | Phó nhóm |
| Nguyễn Mạnh Cường | Thành viên |
| Hồ Thái Nguyên | Thành viên |
| Phan Xuân Phúc | Thành viên |
| Vũ Đức Duy | Thành viên |

Xem [báo cáo dự án](Money_BOT.tex) để biết mục tiêu và phân công ở giai đoạn phân tích.

## Cài đặt và chạy

Cài **Git** và **Python 3.12**. Để build ứng dụng, cài thêm **JDK 17** và dùng Android Studio để cài **Android SDK Platform 35**, **Build Tools 34.0.0** và **Platform Tools**. Nếu dùng máy ảo, cài thêm Android Emulator và tạo một thiết bị trong Device Manager.

### 1. Khởi động máy chủ

```sh
git clone https://github.com/BinT3010/Money_Bot.git
cd Money_Bot
```

**Linux và macOS**

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r MONEY_BOT/backend/requirements.txt
.venv/bin/python MONEY_BOT/scripts/DEMO.py
```

**Windows PowerShell**

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r MONEY_BOT/backend/requirements.txt
.\.venv\Scripts\python.exe MONEY_BOT\scripts\DEMO.py
```

Giữ máy chủ chạy và mở [trang kiểm tra API](http://127.0.0.1:8080/api/health). Máy chủ mặc định lưu dữ liệu thử trong `~/.moneybot-demo`.

### 2. Build và cài APK

Mở thư mục `MONEY_BOT/android` trong Android Studio, chọn **Gradle JDK 17** và chạy app trên thiết bị. Có thể build từ terminal trong thư mục đó bằng `sh gradlew assembleDebug` trên Linux/macOS hoặc `.\gradlew.bat assembleDebug` trên Windows. APK nằm ở `app/build/outputs/apk/debug/app-debug.apk`.

### 3. Kết nối ứng dụng

Trên máy tính, tạo tệp `moneybot-local.txt` với nội dung sau rồi chép vào **Downloads** của máy ảo Android.

```json
{"api_base":"http://10.0.2.2:8080/api"}
```

Trong ứng dụng, chọn **Mở tệp cấu hình**, mở tệp vừa chép rồi chọn **Tạo tài khoản**. Nhập `ăn trưa 45k`, xác nhận bản nháp và mở **Thống kê** để xem khoản chi. Trên điện thoại thật, dùng URL HTTPS mà người vận hành máy chủ cung cấp.

## Tài liệu

- [Hướng dẫn ứng dụng và triển khai](MONEY_BOT/README.md)
- [Hợp đồng API](MONEY_BOT/API_CONTRACT.md)
- [Bản demo web và Android có dữ liệu mô phỏng](https://github.com/BinT3010/Money_Bot/tree/experiment/emulator)
- [Hướng dẫn đóng góp và kiểm thử](CONTRIBUTING.md)
