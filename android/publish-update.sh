#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -lt 1 ]; then
  echo "Usage: ./android/publish-update.sh <version> [release-notes]"
  echo "Example: ./android/publish-update.sh 1.0.2 \"Added offline dark mode sync\""
  exit 1
fi

VERSION="${1#v}"
NOTES="${2:-TraceLab Android v${VERSION} update with latest improvements.}"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
GRADLE_FILE="$SCRIPT_DIR/app/build.gradle.kts"
ENV_FILE="$HOME/.android/tracelab-signing.env"

if [ -f "$ENV_FILE" ]; then
  set -a
  # shellcheck source=/dev/null
  source "$ENV_FILE"
  set +a
fi

node -e '
const fs = require("fs");
const p = process.argv[1];
const ver = process.argv[2];
let src = fs.readFileSync(p, "utf8");
const m = src.match(/versionCode\s*=\s*(\d+)/);
if (!m) throw new Error("versionCode not found");
const nextCode = Number(m[1]) + 1;
src = src.replace(/versionCode\s*=\s*\d+/, "versionCode = " + nextCode);
src = src.replace(/versionName\s*=\s*"[^"]+"/, "versionName = \"" + ver + "\"");
fs.writeFileSync(p, src);
console.log("Bumped versionCode=" + nextCode + ", versionName=" + ver);
' "$GRADLE_FILE" "$VERSION"

cd "$SCRIPT_DIR"
./gradlew testDebugUnitTest assembleRelease --no-daemon

APK_SRC="$SCRIPT_DIR/app/build/outputs/apk/release/app-release.apk"
mkdir -p "$SCRIPT_DIR/release"
cp "$APK_SRC" "$SCRIPT_DIR/release/TraceLab-Android.apk"
APK_NAMED="/tmp/TraceLab-Android-v${VERSION}.apk"
cp "$APK_SRC" "$APK_NAMED"

gh release create "v${VERSION}" "$APK_NAMED" \
  "$SCRIPT_DIR/release/TraceLab-Android.apk" \
  -R Radityaa06/DSA-Visual-Lab \
  --target main \
  --title "TraceLab Android v${VERSION}" \
  --notes "$NOTES"

rm -f "$APK_NAMED"
echo "Published v${VERSION} -> https://github.com/Radityaa06/DSA-Visual-Lab/releases/download/v${VERSION}/TraceLab-Android-v${VERSION}.apk"
