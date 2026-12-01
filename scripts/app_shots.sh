#!/usr/bin/env bash
# Screenshots of the Android app's pages into site/gen/app/, from the debug APK an openride checkout built
# (android/: ./gradlew assembleFossDebug). Starts its own read-only emulator on port 5600 and stops it after, so an
# emulator someone else is running is left alone.
#   OPENRIDE=../openride-wt/integrate scripts/app_shots.sh
set -euo pipefail
SITE="$(cd "$(dirname "$0")/.." && pwd)"
OPENRIDE="$(cd "${OPENRIDE:-$SITE/../openride}" && pwd)"
TC="${OPENRIDE_TOOLCHAIN:-$(cd "$SITE/../openride/.toolchain" && pwd)}"
# shellcheck disable=SC1091
. "$TC/env.sh"
APK="$OPENRIDE/android/app/build/outputs/apk/foss/debug/app-foss-debug.apk"
OUT="$SITE/site/gen/app"
AVD="${AVD:-r4probe}"
DEV=emulator-5600
test -s "$APK" || { echo "no APK at $APK (build it in openride/android first)" >&2; exit 1; }

emulator -avd "$AVD" -port 5600 -read-only -no-window -no-audio -no-boot-anim -no-snapshot > "$SITE/build/emulator.log" 2>&1 &
trap 'adb -s $DEV emu kill >/dev/null 2>&1 || true' EXIT
adb -s $DEV wait-for-device
until [ "$(adb -s $DEV shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ]; do sleep 2; done
sleep "${SETTLE:-40}"   # a cold emulator raises "System UI isn't responding" for a while after boot
adb -s $DEV shell settings put global window_animation_scale 0
adb -s $DEV shell settings put global transition_animation_scale 0
adb -s $DEV shell settings put global verifier_verify_adb_installs 0
for i in 1 2 3; do adb -s $DEV install -r -g "$APK" > /dev/null && break; sleep 10; done
PKG=$(adb -s $DEV shell pm list packages | tr -d '\r' | grep -o 'io.github.pathgao.openride[^ ]*' | head -1)
adb -s $DEV shell am start -W -n "$PKG/io.github.pathgao.openride.MainActivity" > /dev/null
sleep 5
adb -s $DEV shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS > /dev/null

rm -rf "$OUT"; mkdir -p "$OUT"
shot() { adb -s $DEV exec-out screencap -p > "$OUT/$1.png"; echo "wrote $OUT/$1.png"; }
# tap the element whose text is $1 (uiautomator bounds); when the dump fails (Compose screens often never go idle),
# tap at $2,$3 per mille of the screen where that element sits in the current layout
tap() {
  for i in 1 2 3; do adb -s $DEV shell uiautomator dump /sdcard/ui.xml 2>/dev/null | grep -q dumped && break; sleep 3; done
  local b
  b=$(adb -s $DEV exec-out cat /sdcard/ui.xml | grep -o "text=\"$1\"[^>]*bounds=\"\[[0-9]*,[0-9]*\]\[[0-9]*,[0-9]*\]\"" | head -1 | grep -o '\[[0-9,]*\]\[[0-9,]*\]' || true)
  if [ -z "$b" ]; then
    local wh; wh=$(node -e 'const b=require("fs").readFileSync(process.argv[1]);console.log(b.readUInt32BE(16)+"x"+b.readUInt32BE(20))' "$OUT/01-settings.png")
    echo "no UI dump for \"$1\", tapping at $2,$3 of $wh" >&2
    adb -s $DEV shell input tap $((${wh%x*} * $2 / 1000)) $((${wh#*x} * $3 / 1000))
    sleep 3; return 0
  fi
  local x1 y1 x2 y2
  IFS='[],' read -r _ x1 y1 _ x2 y2 _ <<< "$b"
  adb -s $DEV shell input tap $(((x1 + x2) / 2)) $(((y1 + y2) / 2))
  sleep 2
}
shot 01-settings
tap "连接演示码表" 200 241 && shot 02-settings-demo
tap "录骑行数据" 750 79
shot 03-record
