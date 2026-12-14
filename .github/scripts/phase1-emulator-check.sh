#!/usr/bin/env bash
set -Eeuo pipefail
set -x

mkdir -p "${RUNNER_TEMP}/phase1"
on_error() {
  status=$?
  echo "::error::Emulator validation failed with exit code $status at: ${BASH_COMMAND}"
  adb logcat -d -v threadtime > "${RUNNER_TEMP}/phase1/logcat-failure.txt" 2>&1 || true
  exit "$status"
}
trap on_error ERR

BASELINE="${RUNNER_TEMP}/baseline/TraceLab-Android.apk"
NEW_APK="${RUNNER_TEMP}/phase1/TraceLab-Android-v1.2.19.apk"
SCREENSHOTS="${RUNNER_TEMP}/phase1/screenshots"

for file in "$BASELINE" "$NEW_APK"; do
  if [[ ! -s "$file" ]]; then
    echo "::error::Required APK missing or empty: $file"
    exit 1
  fi
done

adb install "$BASELINE" || { echo "::error::Could not install v1.2.18 baseline APK."; exit 1; }
adb install -r "$NEW_APK" || { echo "::error::Install-over upgrade from v1.2.18 to v1.2.19 failed."; exit 1; }
adb shell am force-stop com.tracelab.app
adb shell am start -n com.tracelab.app/.MainActivity
sleep 18
mkdir -p "$SCREENSHOTS"
adb exec-out screencap -p > "$SCREENSHOTS/01-today.png"
adb shell input tap 540 1750
sleep 3
adb exec-out screencap -p > "$SCREENSHOTS/02-path.png"
adb shell input tap 900 1750
sleep 2
adb exec-out screencap -p > "$SCREENSHOTS/03-jump-sheet.png"

for image in "$SCREENSHOTS"/*.png; do
  [[ -s "$image" ]] || { echo "::error::Screenshot missing or empty: $image"; exit 1; }
done

adb logcat -d -v threadtime > "${RUNNER_TEMP}/phase1/logcat-success.txt" 2>&1 || true
trap - ERR
echo "Install-over upgrade and 3 navigation screenshots completed."
