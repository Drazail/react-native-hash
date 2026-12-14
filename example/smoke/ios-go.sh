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
# A UI test addresses the installed app directly, including on a fresh simulator
# where SpringBoard would otherwise ask a person to approve the first deep link.
test "$bundle_id" = host.exp.Exponent
driver="$RUNNER_TEMP/go-ui"
cp -R "$GITHUB_WORKSPACE/example/smoke/go-ui" "$driver"
if ! command -v xcodegen >/dev/null; then brew install xcodegen; fi
(cd "$driver" && xcodegen generate)
if ! xcodebuild test -quiet -project "$driver/GoProbe.xcodeproj" -scheme GoProbe \
    -destination "id=$simulator" -parallel-testing-enabled NO ONLY_ACTIVE_ARCH=YES \
    CODE_SIGNING_ALLOWED=NO -derivedDataPath "$driver/build" -resultBundlePath "$driver/result.xcresult"; then
  tail -n 80 metro-go.log
  xcrun simctl io "$simulator" screenshot "$RUNNER_TEMP/expo-go.png" || true
  xcrun simctl spawn "$simulator" log show --last 5m --style compact \
    --predicate "process == '$executable'" | tail -100 || true
  exit 1
fi
kill -USR2 "$report" 2>/dev/null || true
wait "$report"
