#!/usr/bin/env bash
set -euo pipefail

destination=$1
test ! -e "$destination"
archive=${RNH_ARCHIVE:-}
if [[ -z "$archive" ]]; then archive="$(dirname "$destination")/$(npm pack --silent --pack-destination "$(dirname "$destination")")"; fi
cp -R example/smoke/expo "$destination"
mkdir "$destination/smoke"
cp example/smoke/{checks.js,file-journey.js,report.cjs,ios.sh,ios-go.sh} "$destination/smoke/"
(
  cd "$destination"
  npm install --save "$archive"
  npx expo install expo-dev-client --npm
  npx expo install --check
)
