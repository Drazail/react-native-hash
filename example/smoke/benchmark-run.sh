#!/usr/bin/env bash
set -euo pipefail
work=$RUNNER_TEMP/file-bench
mkdir -p "$work/results"
adb reverse tcp:8765 tcp:8765
for version in baseline candidate; do
  adb install -r "$work/$version/android/app/build/outputs/apk/release/app-release.apk"
  adb shell mkdir -p /sdcard/Android/data/com.example/files
  adb shell dd if=/dev/zero of=/sdcard/Android/data/com.example/files/rnh-benchmark.bin bs=1048576 count=64
  RNH_METRICS="$work/results/$version.json" node example/smoke/report.cjs &
  reporter=$!
  trap 'kill "$reporter" 2>/dev/null || true' EXIT
  for ((attempt=0;attempt<40;attempt++)); do
    if curl -s --max-time 1 http://localhost:8765/ >/dev/null; then break; fi
    sleep 0.25
  done
  curl -s --max-time 1 http://localhost:8765/ >/dev/null
  adb shell am start -W -n com.example/.MainActivity
  while kill -0 "$reporter" 2>/dev/null; do
    adb shell dumpsys meminfo com.example >> "$work/results/$version-memory.txt"
    sleep 0.25
  done
  wait "$reporter"
  adb shell am force-stop com.example
done
node - "$work/results" <<'NODE'
const fs=require('node:fs'),crypto=require('node:crypto'),dir=process.argv[2];
const expected=crypto.createHash('sha256'),block=Buffer.alloc(1048576);
for(let i=0;i<64;i++) expected.update(block);
const digest=expected.digest('hex');
for(const version of ['baseline','candidate']){
  const data=JSON.parse(fs.readFileSync(dir+'/'+version+'.json'));
  if(data.digest!==digest || data.milliseconds.length!==5) throw Error('Invalid benchmark result');
  const ms=data.milliseconds.sort((a,b)=>a-b)[2];
  const mem=fs.readFileSync(dir+'/'+version+'-memory.txt','utf8');
  const rss=[...mem.matchAll(/TOTAL RSS:\s*([\d,]+)/g)].map(m=>Number(m[1].replaceAll(',','')));
  if(!rss.length) throw Error('Missing process RSS samples');
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
    version+' — '+(64000/ms).toFixed(1)+' MiB/s median, '+Math.max(...rss)+' KiB maximum sampled process RSS, '+data.worstTickGapMs.toFixed(1)+' ms maximum JS timer gap\n\n');
}
NODE
