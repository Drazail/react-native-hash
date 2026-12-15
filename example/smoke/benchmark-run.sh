#!/usr/bin/env bash
set -euo pipefail
work=$RUNNER_TEMP/file-bench
mkdir -p "$work/results"
adb reverse tcp:8765 tcp:8765
for version in baseline candidate; do
  adb install -r "$work/$version/android/app/build/outputs/apk/release/app-release.apk"
done

run_app() {
  local version=$1 phase=$2 package="com.example.$1"
  RNH_BENCH_PHASE="$phase" RNH_METRICS="$work/results/$version-$phase.json" node example/smoke/report.cjs &
  reporter=$!
  trap 'kill "$reporter" 2>/dev/null || true' EXIT
  for ((attempt=0;attempt<40;attempt++)); do
    if curl -s --max-time 1 http://localhost:8765/ >/dev/null; then break; fi
    sleep 0.25
  done
  curl -s --max-time 1 http://localhost:8765/ >/dev/null
  adb shell am start -W -n "$package/com.example.MainActivity"
  while [[ "$phase" == memory ]] && kill -0 "$reporter" 2>/dev/null; do
    adb shell dumpsys meminfo "$package" >> "$work/results/$version-memory.txt"
    sleep 0.25
  done
  wait "$reporter"
  adb shell am force-stop "$package"
}
# Counterbalance run order. Collect memory separately, since dumpsys itself
# competes with the application for CPU time on virtual hardware.
run_app baseline first
run_app candidate first
run_app candidate second
run_app baseline second
run_app baseline memory
run_app candidate memory
run_app candidate folders
node - "$work/results" <<'NODE'
const fs=require('node:fs'),crypto=require('node:crypto'),dir=process.argv[2];
const expected=crypto.createHash('sha256'),block=Buffer.alloc(1048576);
for(let i=0;i<64;i++) expected.update(block);
const digest=expected.digest('hex');
for(const version of ['baseline','candidate']){
  const results=['first','second','memory'].map(phase=>JSON.parse(fs.readFileSync(dir+'/'+version+'-'+phase+'.json')));
  if(results.some(data=>data.digest!==digest || data.milliseconds.length!==5)) throw Error('Invalid benchmark result');
  const timed=results.slice(0,2);
  const samples=timed.flatMap(data=>data.milliseconds).sort((a,b)=>a-b);
  const ms=(samples[4]+samples[5])/2;
  const gap=Math.max(...timed.map(data=>data.worstTickGapMs));
  const mem=fs.readFileSync(dir+'/'+version+'-memory.txt','utf8');
  const rss=[...mem.matchAll(/TOTAL RSS:\s*([\d,]+)/g)].map(m=>Number(m[1].replaceAll(',','')));
  if(!rss.length) throw Error('Missing process RSS samples');
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
    version+' — '+(64000/ms).toFixed(1)+' MiB/s median, '+Math.max(...rss)+' KiB maximum sampled process RSS, '+gap.toFixed(1)+' ms maximum JS timer gap\n\n');
}
NODE
