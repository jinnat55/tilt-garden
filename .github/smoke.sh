#!/usr/bin/env bash
# Runs inside the Android emulator: install the debug APK, start it, make sure it stays alive and paints something.
set -u
mkdir -p smoke
adb install -r app-debug.apk || { echo "install failed"; exit 1; }
adb logcat -c
adb shell am start -n com.jinnat55.tiltgarden/.MainActivity
sleep 40
adb shell input keyevent KEYCODE_WAKEUP
adb exec-out screencap -p > smoke/launch.png
adb logcat -d > smoke/logcat.txt
PID=$(adb shell pidof com.jinnat55.tiltgarden | tr -d '\r')
SIZE=$(stat -c %s smoke/launch.png)
echo "pid=$PID screenshot_bytes=$SIZE"
fail=0
[ -z "$PID" ] && { echo "FAIL: app is not running"; fail=1; }
grep -q "FATAL EXCEPTION" smoke/logcat.txt && { echo "FAIL: crash in logcat"; grep -A8 "FATAL EXCEPTION" smoke/logcat.txt | head -30; fail=1; }
grep -qi "Uncaught" smoke/logcat.txt && { echo "FAIL: JavaScript error"; grep -i "Uncaught" smoke/logcat.txt | head; fail=1; }
[ "$SIZE" -lt 60000 ] && { echo "FAIL: screenshot looks blank"; fail=1; }
exit $fail
