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
bundle_id=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$app/Info.plist")
xcrun simctl bootstatus "$simulator" -b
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
# Use the same deep-link approval and launch as the SDK 58 Expo CLI. Raw
# simctl openurl can leave an unattended fresh simulator on its Open dialog.
node - "$simulator" "$bundle_id" <<'NODE'
const path = require('node:path');
const expo = path.dirname(require.resolve('expo/package.json'));
const cli = path.dirname(require.resolve('@expo/cli/package.json', {paths:[expo]}));
const {openUrlAsync} = require(path.join(cli,'build/src/start/platforms/ios/simctl.js'));
openUrlAsync({udid:process.argv[2]}, {url:'exp://127.0.0.1:8081',appId:process.argv[3]})
  .catch(error=>{console.error(error); process.exitCode=1;});
NODE
kill -USR2 "$report" 2>/dev/null || true
if ! wait "$report"; then
  tail -n 80 metro-go.log
  xcrun simctl io "$simulator" screenshot "$RUNNER_TEMP/expo-go.png" || true
  xcrun simctl spawn "$simulator" log show --last 4m --style compact \
    --predicate "process == '$executable'" | tail -100 || true
  exit 1
fi
