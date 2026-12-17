#!/usr/bin/env bash
set -euo pipefail

# The published 4.x peer ranges exclude these releases. Only bypass them in this fixture.
case "$1" in
  0.72.17)
    preset=metro-react-native-babel-preset
    deps=(react@18.2.0 @react-native/metro-config@0.72.12 metro@0.76.9 "$preset@0.76.9")
    ;;
  0.79.0)
    preset=@react-native/babel-preset
    deps=(react@19.0.0 @react-native/metro-config@0.79.0 metro@0.82.0 metro-config@0.82.0 "$preset@0.79.0")
    ;;
  *) exit 2 ;;
esac
printf '{"name":"hash-compat","private":true,"version":"1.0.0"}\n' > package.json
printf "module.exports = {presets: ['module:%s']};\n" "$preset" > babel.config.js
npm install --ignore-scripts --legacy-peer-deps --no-audit --no-fund \
  react-native-hash@4.1.0 "react-native@$1" @babel/core@7 @babel/runtime@7 "${deps[@]}"
