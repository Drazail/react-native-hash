#!/usr/bin/env bash
set -euo pipefail
rn="$PWD/node_modules/react-native"
src="$PWD/node_modules/react-native-hash/ios"
sdk=$(xcrun --sdk iphonesimulator --show-sdk-path)
target="$(uname -m)-apple-ios15.1-simulator"

# Expose the public bridge headers under the same names used by React-Core.
mkdir -p headers/React
cp "$rn"/React/Base/*.h "$rn/React/Modules/RCTEventEmitter.h" headers/React/
deprecations="$rn/ReactApple/Libraries/RCTFoundation/RCTDeprecation/Exported"
if [[ -d "$deprecations" ]]; then ln -s "$deprecations" headers/RCTDeprecation; fi
xcrun clang -target "$target" -isysroot "$sdk" -Iheaders -fobjc-arc -fmodules -c "$src"/*.m
xcrun clang -target "$target" -isysroot "$sdk" -c "$src/engine/react_hash.c"
xcrun swiftc -target "$target" -sdk "$sdk" -parse-as-library -module-name RNHash -c "$src"/providers/*.swift
