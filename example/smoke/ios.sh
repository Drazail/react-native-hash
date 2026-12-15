#!/usr/bin/env bash
set -euo pipefail

app=$1
simulator=$2

xcrun simctl bootstatus "$simulator" -b
xcrun simctl install "$simulator" "$app"
bundle_id=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$app/Info.plist")
fixture="$(xcrun simctl get_app_container "$simulator" "$bundle_id" data)/Documents/rn-hash-smoke"
mkdir -p "$fixture"/{first,second,empty,details}
python3 -c 'import sys; open(sys.argv[1], "wb").write(b"a"*131075)' "$fixture/details/sample-π.txt"
: > "$fixture/details/zero.dat"
printf abc > "$fixture/first/one.txt"
printf hello > "$fixture/second/two.txt"
printf abc > "$fixture/second/three.txt"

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
