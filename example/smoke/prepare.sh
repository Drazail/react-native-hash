#!/usr/bin/env bash
set -euo pipefail

destination=$1
test ! -e "$destination"
archive=$(npm pack --silent --pack-destination "$(dirname "$destination")")
cp -R example "$destination"
cp example/smoke/index.js "$destination/index.js"
(
  cd "$destination"
  npm install --save --package-lock=false "$(dirname "$destination")/$archive"
)
