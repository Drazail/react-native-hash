#!/usr/bin/env bash
set -euo pipefail

consumer=$1
mode=${2:-react-native}
cd "$consumer"
node smoke/report.cjs &
report_pid=$!
case "$mode" in
  react-native) npm start -- --port 8081 > metro.log 2>&1 & ;;
  expo-go)
    EXPO_PUBLIC_SMOKE_NATIVE_ANDROID=0 node node_modules/expo/bin/cli start --go --localhost --port 8081 > metro.log 2>&1 &
    ;;
  expo-dev-client)
    EXPO_PUBLIC_SMOKE_NATIVE_ANDROID=1 node node_modules/expo/bin/cli start --dev-client --localhost --port 8081 > metro.log 2>&1 &
    ;;
esac
metro_pid=$!

cleanup() {
  kill "$report_pid" "$metro_pid" 2>/dev/null || true
  wait "$report_pid" "$metro_pid" 2>/dev/null || true
}
trap cleanup EXIT

for ((attempt = 0; attempt < 60; attempt++)); do
  if curl -fsS http://localhost:8081/status >/dev/null 2>&1; then
    break
  fi
  sleep 1
done
curl -fsS http://localhost:8081/status >/dev/null

adb reverse tcp:8081 tcp:8081
adb reverse tcp:8765 tcp:8765
adb install -r "$RUNNER_TEMP/document-provider/grants.apk"
if [[ "$mode" == expo-go ]]; then
  adb install -r "$3"
else
  adb install -r android/app/build/outputs/apk/debug/app-debug.apk
  if [[ "$mode" == react-native ]]; then
    # Metro is already forwarded through adb. Use loopback instead of the
    # emulator LAN alias so target SDK 37 does not require a LAN permission.
    adb shell run-as com.example mkdir -p shared_prefs
    echo '<map><string name="debug_http_host">127.0.0.1:8081</string></map>' |
      adb shell -T run-as com.example tee shared_prefs/com.example_preferences.xml >/dev/null
  fi
  adb shell run-as com.example mkdir -p files/rn-hash-smoke/first files/rn-hash-smoke/second files/rn-hash-smoke/empty files/rn-hash-smoke/details
  python3 -c 'import sys; sys.stdout.buffer.write(b"a"*131075)' | adb shell -T run-as com.example tee files/rn-hash-smoke/details/sample-π.txt >/dev/null
  adb shell run-as com.example touch files/rn-hash-smoke/details/zero.dat
  printf abc | adb shell -T run-as com.example tee files/rn-hash-smoke/first/one.txt >/dev/null
  printf hello | adb shell -T run-as com.example tee files/rn-hash-smoke/second/two.txt >/dev/null
  printf abc | adb shell -T run-as com.example tee files/rn-hash-smoke/second/three.txt >/dev/null

fi

adb shell input keyevent KEYCODE_WAKEUP
adb shell wm dismiss-keyguard
adb shell am start -W -n org.rnh.fixture/.Grant --es mode "$mode"
if [[ "$mode" == react-native ]]; then
  # The picker grants above are explicit package grants. Bring the bare
  # consumer forward directly on emulator images that restrict app launches.
  adb shell am start -W -n com.example/.MainActivity
fi

if ! wait "$report_pid"; then
  adb shell dumpsys activity permissions | grep org.rnh.fixture || true
  tail -n 60 metro.log
  adb shell dumpsys activity activities | grep -E 'mResumedActivity|topResumedActivity' || true
  adb logcat -b crash -d | tail -n 60
  adb logcat -d -s ReactNativeJS ReactNative AndroidRuntime | tail -n 100
  exit 1
fi
if [[ "$mode" == expo-go ]]; then
  adb shell am force-stop host.exp.exponent
fi
echo "$mode smoke checks passed."
