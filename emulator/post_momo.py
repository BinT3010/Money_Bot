"""Post a synthetic MoMo notification to the dedicated Money Bot emulator."""

import argparse
import os
from pathlib import Path
import re
import shutil
import subprocess

BUNDLE = Path(__file__).resolve().parent
AVD = "MoneyBotDemo_API35"
MOMO = "com.mservice.momotransfer"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("sample", choices=["debit", "incoming", "otp", "promo"])
    parser.add_argument("--serial", default="emulator-5580")
    args = parser.parse_args()
    if not re.fullmatch(r"emulator-[0-9]+", args.serial):
        parser.error("--serial must identify the demo emulator")
    sdk = os.environ.get("ANDROID_HOME") or os.environ.get("ANDROID_SDK_ROOT")
    adb_name = "adb.exe" if os.name == "nt" else "adb"
    adb = str(Path(sdk) / "platform-tools" / adb_name) if sdk else shutil.which(adb_name)
    if not adb:
        parser.error("set ANDROID_HOME or add Android platform-tools to PATH")
    command = [adb, "-s", args.serial]
    response = subprocess.check_output([*command, "emu", "avd", "name"], text=True)
    if response.splitlines()[0].strip() != AVD:
        parser.error(f"the target AVD must be {AVD}")
    sender = BUNDLE / "notification-sender" / "MoMo-Synthetic-Sender.apk"
    subprocess.run([*command, "install", "-r", str(sender)], check=True)
    subprocess.run([*command, "shell", "pm", "grant", MOMO, "android.permission.POST_NOTIFICATIONS"], check=True)
    subprocess.run([
        *command, "shell", "am", "broadcast", "--include-stopped-packages",
        "-n", f"{MOMO}/.PostDemo", "--es", "sample", args.sample,
    ], check=True)


if __name__ == "__main__":
    main()
