#!/usr/bin/env bash
set -euo pipefail

consumer=$1
cd "$consumer"
node smoke/report.cjs &
report_pid=$!
npm start -- --port 8081 > metro.log 2>&1 &
metro_pid=$!

cleanup() {
  kill "$report_pid" "$metro_pid" 2>/dev/null || true
}
trap cleanup EXIT

for ((attempt = 0; attempt < 60; attempt++)); do
  if curl -fsS http://localhost:8081/status >/dev/null 2>&1; then
    break
  fi
  sleep 1
done
curl -fsS http://localhost:8081/status >/dev/null

adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb reverse tcp:8081 tcp:8081
adb reverse tcp:8765 tcp:8765
adb shell run-as com.example mkdir -p files/rn-hash-smoke/first files/rn-hash-smoke/second files/rn-hash-smoke/empty
printf abc | adb shell -T run-as com.example tee files/rn-hash-smoke/first/one.txt >/dev/null
printf hello | adb shell -T run-as com.example tee files/rn-hash-smoke/second/two.txt >/dev/null
printf abc | adb shell -T run-as com.example tee files/rn-hash-smoke/second/three.txt >/dev/null
adb shell am start -W -n com.example/.MainActivity

if ! wait "$report_pid"; then
  tail -n 60 metro.log
  adb logcat -d -s ReactNativeJS ReactNative AndroidRuntime | tail -n 100
  exit 1
fi
