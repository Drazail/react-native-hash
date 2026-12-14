#!/usr/bin/env bash
set -euo pipefail
src=$(cd "$(dirname "$0")" && pwd)
out=$1
tools="$ANDROID_HOME/build-tools/37.0.0"
platform="$ANDROID_HOME/platforms/android-37.0/android.jar"
mkdir -p "$out"/{classes,dex}
javac --release 8 -classpath "$platform" -d "$out/classes" "$src"/*.java
"$tools/d8" --lib "$platform" --min-api 24 --output "$out/dex" "$out"/classes/org/rnh/fixture/*.class
"$tools/aapt2" link -I "$platform" --manifest "$src/AndroidManifest.xml" -o "$out/fixture.apk"
(cd "$out/dex" && zip -q "$out/fixture.apk" classes.dex)
"$tools/zipalign" -f 4 "$out/fixture.apk" "$out/aligned.apk"
keytool -genkeypair -keystore "$out/test.jks" -storepass android -keypass android -alias test -keyalg RSA -validity 2 -dname "CN=Local test fixture"
"$tools/apksigner" sign --ks "$out/test.jks" --ks-pass pass:android --out "$out/grants.apk" "$out/aligned.apk"
