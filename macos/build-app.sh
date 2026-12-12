#!/bin/bash
# Builds a native Jarvis.app on a Mac. Requires the Xcode Command Line Tools.
set -euo pipefail
cd "$(dirname "$0")"

if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "Jarvis is a Mac app. Run this script on your Mac."
  exit 1
fi

if ! command -v swift >/dev/null 2>&1; then
  echo "Install the Xcode Command Line Tools first: xcode-select --install"
  exit 1
fi

swift build -c release --product Jarvis

DEST="dist/Jarvis.app"
rm -rf "$DEST"
mkdir -p "$DEST/Contents/MacOS" "$DEST/Contents/Resources"
cp .build/release/Jarvis "$DEST/Contents/MacOS/Jarvis"
cp App/Info.plist "$DEST/Contents/Info.plist"

if [[ -f App/icon.png ]] && command -v sips >/dev/null 2>&1 && command -v iconutil >/dev/null 2>&1; then
  ICONSET="$(mktemp -d)/AppIcon.iconset"
  mkdir -p "$ICONSET"
  for size in 16 32 128 256 512; do
    sips -z "$size" "$size" App/icon.png --out "$ICONSET/icon_${size}x${size}.png" >/dev/null
    double=$((size * 2))
    sips -z "$double" "$double" App/icon.png --out "$ICONSET/icon_${size}x${size}@2x.png" >/dev/null
  done
  iconutil -c icns "$ICONSET" -o "$DEST/Contents/Resources/AppIcon.icns"
fi

codesign --force --sign - "$DEST"
echo "Built $DEST"
echo "First launch: if macOS blocks it, right-click Jarvis.app and choose Open."
echo "Open it with: open \"$DEST\""
