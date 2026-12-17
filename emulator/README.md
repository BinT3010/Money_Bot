# Money Bot portable demo

Run the web client and Android app on a second computer with the same synthetic
demo data. The example uses an x86_64 host with Android SDK Platform Tools,
Android Emulator, and Python 3.12. On ARM hosts, select an API 35 Google APIs
image for the host's architecture and retain the display and memory settings
in [avd/config.ini](avd/config.ini).

## 1. Clone the demo branch

```sh
git clone --branch experiment/emulator https://github.com/BinT3010/Money_Bot.git
cd Money_Bot
```

Run the backend and emulator on the same computer for the portable demo. The
browser uses `127.0.0.1` and Android reaches the same backend through `10.0.2.2`.

## 2. Start the backend and website

**Linux and macOS**

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r MONEY_BOT/backend/requirements.txt
.venv/bin/python emulator/demo.py
```

**Windows PowerShell**

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r MONEY_BOT/backend/requirements.txt
.\.venv\Scripts\python.exe emulator\demo.py
```

Open <http://127.0.0.1:8080/web/>. The launcher creates two accounts with random
passwords in `emulator/.demo-state/demo-login.json` on first start. Use
`preview@moneybot.example` for the expense history, budget, and bills, or
`momo@moneybot.example` for the confirmed MoMo example. A restart keeps the
current accounts and data. Use `--data-dir` with a new directory for a fresh
copy of the fixtures.

The local backend listens on loopback. Chat and receipt processing can use
the bundled local parser and classifier. To demo the configured remote LLM,
provide `MONEY_CHAT_AI_URL`, `MONEY_CHAT_AI_MODEL`, and
`MONEY_CHAT_AI_KEY_FILE` in the backend process environment. Keep the key
file outside the checkout.

Check <http://127.0.0.1:8080/api/health> before opening the app. Keep this
terminal open while testing both clients. The expense history fixture uses
July–December 2026. Choose December 2026 to see its latest seeded entries.

## 3. Start Android

In Android Studio Device Manager, create a Pixel 5 AVD named
`MoneyBotDemo_API35` with the Android 35 Google APIs x86_64 image. Set 2560 MiB
RAM and four cores. The remaining display settings are in
[avd/config.ini](avd/config.ini). The path to the Android SDK and the AVD's
userdata images are specific to the new computer.

Run `emulator` and `adb` from the Android SDK's `emulator` and `platform-tools`
directories, or add those directories to your PATH. Start the emulator:

```sh
emulator -avd MoneyBotDemo_API35 -port 5580 -memory 2560
```

In another terminal at the repository root:

```sh
adb -s emulator-5580 wait-for-device
adb -s emulator-5580 install -r emulator/MoneyBot-local.apk
adb -s emulator-5580 push emulator/local-emulator-config.txt /sdcard/Download/
adb -s emulator-5580 push MONEY_BOT/examples/hoa_don_mau.png /sdcard/Download/
```

Open Money Bot, choose **Mở tệp cấu hình**, open
`local-emulator-config.txt` from **Downloads**, and sign in using one of the
locally generated accounts. The config connects to the backend on this
emulator's host. If you changed the backend port, update the config before
importing it. The sample receipt is in **Downloads**.

## 4. Run the demo

| Feature | Input | Expected result |
| --- | --- | --- |
| Chat | `Ăn bún bò, 45k hôm nay` | A 45,000 ₫ food expense draft |
| Form | Open **Thêm khoản chi** and enter 45,000 ₫, **Ăn uống** | The confirmed expense appears in **Thống kê** |
| Receipt | Open **Quét** and choose `hoa_don_mau.png` | The app shows OCR text and an editable draft |
| Web theme | Open **Tài khoản** and select **Giao diện** | The theme follows the signed-in account |

### MoMo

Enable notification access with **Bật đọc thông báo MoMo** in the Android
app. Post a synthetic 45,000 ₫ debit to the named emulator:

```sh
python3.12 emulator/post_momo.py debit
```

On Windows, run `py -3.12 emulator\post_momo.py debit`. Open the Android
notification shade to show the message. Refresh the Money Bot
inbox, create a draft, and confirm it. Sign in to the browser with the same
account to see the transaction. The MoMo fixture account already has one
confirmed expense. The newly confirmed expense adds one row. Replay the
`incoming`, `otp`, and `promo` cases to check that the app skips them.

The [synthetic sender](notification-sender/) uses the MoMo package identifier
on this test AVD so Android routes the notification through the app's MoMo
filter. Its APK only posts local test notifications. The replay script targets
the named emulator.

## Troubleshoot setup

- If the browser opens but Android cannot connect, check the imported config for
  `http://10.0.2.2:8080/api`. Use the same port as the backend.
- If `adb` sees multiple devices, keep `-s emulator-5580` on install and push
  commands. If you used another console port, use its serial for those commands
  and pass `--serial` to `post_momo.py`.
- If the MoMo inbox stays empty, check notification access for Money Bot in the
  emulator's Settings, then refresh the inbox.

## Exported state and memory

[finance.json](fixtures/finance.json) holds the synthetic account data.
[scenarios.json](fixtures/scenarios.json) holds the sample chat, form, receipt,
and notification inputs. [memory-profile.txt](avd/memory-profile.txt) records
the emulator and app RAM measurements. The bundle recreates the state from
fixtures and generates fresh credentials. You can save a private snapshot of
the new emulator in Android Studio after setup.
