#!/usr/bin/env bash
# Baut die APK ohne Gradle/Android Studio – nur mit Paketen aus Debian/Ubuntu:
#   sudo apt install android-sdk-platform-23 aapt dalvik-exchange zipalign apksigner zip
#
# Aufruf:  tools/build-apk.sh [modul]     (modul = app | decks, Standard: app)
# Ergebnis: build/nogradle/<modul>/<AppName>-<version>.apk
set -euo pipefail

ROOT=$(cd "$(dirname "$0")/.." && pwd)
MODULE=${1:-app}
SRC=$ROOT/$MODULE/src/main
GRADLE_FILE=$ROOT/$MODULE/build.gradle.kts
ANDROID_JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
KEYSTORE=${KEYSTORE:-$ROOT/keystore/debug.keystore}
OUT=$ROOT/build/nogradle/$MODULE
[ -f "$GRADLE_FILE" ] || { echo "Unbekanntes Modul: $MODULE" >&2; exit 1; }

# Versionen aus app/build.gradle.kts lesen (eine Quelle für beide Build-Wege).
field() { grep -oP "^\s*$1\s*=\s*\"?\K[^\"\s]+" "$GRADLE_FILE" | head -1; }
PKG=$(field applicationId)
MIN_SDK=$(field minSdk)
TARGET_SDK=$(field targetSdk)
VERSION_CODE=$(field versionCode)
VERSION_NAME=$(field versionName)
APP_NAME=$(grep -oP '<string name="app_name">\K[^<]+' "$SRC/res/values/strings.xml" | tr -d ' ')

DX=$(command -v dalvik-exchange || command -v dx)

rm -rf "$OUT"
mkdir -p "$OUT/gen" "$OUT/classes" "$OUT/dex"

echo "==> Manifest ($PKG $VERSION_NAME, minSdk $MIN_SDK, targetSdk $TARGET_SDK)"
sed "s#<manifest #<manifest package=\"$PKG\" #" "$SRC/AndroidManifest.xml" > "$OUT/AndroidManifest.xml"

echo "==> Ressourcen"
aapt2 compile --dir "$SRC/res" -o "$OUT/res.zip"
aapt2 link -o "$OUT/base.apk" -I "$ANDROID_JAR" \
  --manifest "$OUT/AndroidManifest.xml" --java "$OUT/gen" \
  --min-sdk-version "$MIN_SDK" --target-sdk-version "$TARGET_SDK" \
  --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" \
  "$OUT/res.zip"

echo "==> Java kompilieren"
find "$SRC/java" "$OUT/gen" -name '*.java' > "$OUT/sources.txt"
javac -nowarn -Xlint:-options -source 8 -target 8 -encoding UTF-8 \
  -bootclasspath "$ANDROID_JAR" -d "$OUT/classes" @"$OUT/sources.txt"

echo "==> Dex"
"$DX" --dex --min-sdk-version="$MIN_SDK" --output="$OUT/dex/classes.dex" "$OUT/classes"

echo "==> Packen, ausrichten, signieren"
cp "$OUT/base.apk" "$OUT/unsigned.apk"
(cd "$OUT/dex" && zip -q -X "$OUT/unsigned.apk" classes.dex)
zipalign -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"
FINAL="$OUT/$APP_NAME-$VERSION_NAME.apk"
apksigner sign --ks "$KEYSTORE" --ks-pass pass:android --key-pass pass:android \
  --ks-key-alias androiddebugkey --out "$FINAL" "$OUT/aligned.apk"
apksigner verify "$FINAL"
echo "Fertig: $FINAL"
