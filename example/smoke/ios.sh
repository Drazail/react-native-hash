#!/usr/bin/env bash
set -euo pipefail

app=$1
simulator=$2

xcrun simctl bootstatus "$simulator" -b
xcrun simctl install "$simulator" "$app"
bundle_id=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$app/Info.plist")

node smoke/report.cjs &
report_pid=$!
trap 'kill "$report_pid" 2>/dev/null || true' EXIT

xcrun simctl launch "$simulator" "$bundle_id"

if ! wait "$report_pid"; then
  executable=$(/usr/libexec/PlistBuddy -c 'Print CFBundleExecutable' "$app/Info.plist")
  xcrun simctl spawn "$simulator" log show --last 5m \
    --predicate "process == '$executable'" --style compact | tail -n 100
  exit 1
fi
