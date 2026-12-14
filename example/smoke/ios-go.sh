#!/usr/bin/env bash
set -euo pipefail
simulator=$1
archive="$RUNNER_TEMP/expo-go-ios"
mkdir -p "$archive"
curl --fail --location --retry 3 -o "$archive/go.tar.gz" \
  https://github.com/expo/expo-go-releases/releases/download/Expo-Go-58.0.7/Expo-Go-58.0.7.tar.gz
# Expo distributes the contents of the simulator bundle at the archive root.
app="$archive/ExpoGo.app"
mkdir -p "$app"
tar -xzf "$archive/go.tar.gz" -C "$app"
executable=$(/usr/libexec/PlistBuddy -c 'Print CFBundleExecutable' "$app/Info.plist")
test -x "$app/$executable"
xcrun simctl install "$simulator" "$app"
node smoke/report.cjs --wait-for-launch &
report=$!
CI=1 node node_modules/expo/bin/cli start --go --localhost --port 8081 > metro-go.log 2>&1 &
metro=$!
trap 'kill "$metro" "$report" 2>/dev/null || true' EXIT
for ((i=0;i<90;i++)); do
  if curl -fsS http://localhost:8081/status >/dev/null 2>&1; then break; fi
  sleep 1
done
curl -fsS http://localhost:8081/status >/dev/null
xcrun simctl openurl "$simulator" 'exp://127.0.0.1:8081'
kill -USR2 "$report" 2>/dev/null || true
wait "$report" || { tail -n 80 metro-go.log; exit 1; }
