#!/usr/bin/env bash
set -euo pipefail

destination=$1
test ! -e "$destination"
archive=$(npm pack --silent --pack-destination "$(dirname "$destination")")
cp -R example/smoke/expo "$destination"
mkdir "$destination/smoke"
cp example/smoke/checks.js example/smoke/report.cjs example/smoke/ios.sh "$destination/smoke/"
(
  cd "$destination"
  npm install --save "$(dirname "$destination")/$archive"
  npx expo install expo-constants expo-dev-client --npm
  npx expo install --check
)
