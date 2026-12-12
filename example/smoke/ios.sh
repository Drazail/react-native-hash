#!/usr/bin/env bash
set -euo pipefail

app=$1
simulator=$2

xcrun simctl bootstatus "$simulator" -b
xcrun simctl install "$simulator" "$app"
bundle_id=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$app/Info.plist")

node smoke/report.cjs --wait-for-launch &
report_pid=$!
trap 'kill "$report_pid" 2>/dev/null || true' EXIT

for ((attempt = 0; attempt < 30; attempt++)); do
  if curl --silent --max-time 1 --output /dev/null http://127.0.0.1:8765/; then
    break
  fi
  sleep 1
done
curl --silent --show-error --max-time 1 --output /dev/null http://127.0.0.1:8765/

xcrun simctl launch "$simulator" "$bundle_id"
# The app can already have reported by the time simctl returns.
kill -USR2 "$report_pid" 2>/dev/null || true

if ! wait "$report_pid"; then
  executable=$(/usr/libexec/PlistBuddy -c 'Print CFBundleExecutable' "$app/Info.plist")
  xcrun simctl spawn "$simulator" log show --last 5m \
    --predicate "process == '$executable'" --style compact | tail -n 100
  exit 1
fi
