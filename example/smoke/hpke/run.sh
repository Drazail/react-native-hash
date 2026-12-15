#!/usr/bin/env bash
set -euo pipefail
src=example/smoke/hpke
package="$RUNNER_TEMP/hash-example/node_modules/react-native-hash/android/src/main/java/com/drazail/RNHash"
out="$RUNNER_TEMP/hpke-vectors"
platform="$ANDROID_HOME/platforms/android-37.0/android.jar"
mkdir -p "$out"/{classes,dex}
javac --release 8 -classpath "$platform" -d "$out/classes" "$package"/Host{Crypto,Curves,Hpke,Rsa}.java "$src/HpkeVectors.java"
"$ANDROID_HOME/build-tools/37.0.0/d8" --lib "$platform" --min-api 24 --output "$out/dex" "$out"/classes/com/drazail/RNHash/*.class
(cd "$out/dex" && zip -q "$out/vectors.jar" classes.dex)
adb push "$out/vectors.jar" "$src/rfc9180.tsv" /data/local/tmp/
adb shell chmod 444 /data/local/tmp/vectors.jar
adb shell 'CLASSPATH=/data/local/tmp/vectors.jar app_process / com.drazail.RNHash.HpkeVectors /data/local/tmp/rfc9180.tsv'
