# Money Bot emulator demo

Use this branch to run the Money Bot web and Android demo on a second computer.
It includes [an installable APK](emulator/MoneyBot-local.apk), a synthetic expense
history, a sample receipt, and a MoMo notification replay tool.

## Start here

```sh
git clone --branch experiment/emulator https://github.com/BinT3010/Money_Bot.git
cd Money_Bot
```

1. Install Python 3.12 and Android Studio. Follow the [backend setup for Linux,
   macOS, or Windows](emulator/README.md#2-start-the-backend-and-website) and run
   `emulator/demo.py`.
2. Open the [local website](http://127.0.0.1:8080/web/) and sign in with an account
   generated in `emulator/.demo-state/demo-login.json`.
3. [Create the Android 35 emulator and install the APK](emulator/README.md#3-start-android).
   Open **Mở tệp cấu hình**, import `local-emulator-config.txt` from **Downloads**,
   and sign in with the same account.
4. [Try Chat, the form, OCR, and the MoMo replay](emulator/README.md#4-run-the-demo).
   Confirm a simulated MoMo expense in Android and view it in the browser.

The [full emulator guide](emulator/README.md) includes troubleshooting, hardware
settings, and memory measurements. See the [main README](https://github.com/BinT3010/Money_Bot/blob/main/README.md)
for the project team and standard installation.
