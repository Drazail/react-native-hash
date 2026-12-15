#!/usr/bin/env bash
set -euo pipefail

destination=$1
test ! -e "$destination"
archive=${RNH_ARCHIVE:-}
if [[ -z "$archive" ]]; then archive="$(dirname "$destination")/$(npm pack --silent --pack-destination "$(dirname "$destination")")"; fi
cp -R example "$destination"
cp example/smoke/index.js "$destination/index.js"
(
  cd "$destination"
  npm install --save --package-lock=false "$archive"
)
