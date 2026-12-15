#!/usr/bin/env bash
set -euo pipefail
work=$RUNNER_TEMP/file-bench
mkdir -p "$work/registry"
name=$(npm pack react-native-hash@4.0.0 --silent --pack-destination "$work/registry")
for version in baseline candidate; do
  archive="$RNH_ARCHIVE"
  if [[ "$version" == baseline ]]; then archive="$work/registry/$name"; fi
  RNH_ARCHIVE="$archive" bash example/smoke/prepare.sh "$work/$version"
  app="$work/$version"
  cp example/smoke/benchmark-app.js "$app/index.js"
  if [[ "$version" == baseline ]]; then
    echo "import RNHash from 'react-native-hash'; export const hashFile=(...args)=>RNHash.hashFile(...args); export const hashFilesForFolder=undefined;" > "$app/benchmark-backend.js"
  else
    echo "export {hashFile,hashFilesForFolder} from 'react-native-hash/files';" > "$app/benchmark-backend.js"
  fi
  package="com.example.$version"
  sed -i "s/applicationId \"com.example\"/applicationId \"$package\"/" "$app/android/app/build.gradle"
  echo "export const fixturePath='/data/user/0/$package/files/rnh-benchmark.bin';" >> "$app/benchmark-backend.js"
  # Seed from the app UID before RN starts. Scoped storage also applies to release apps.
  sed -i '/super.onCreate()/a\    java.io.File(filesDir, "rnh-tiny").apply { if (mkdir()) repeat(1024) { java.io.File(this, it.toString()).writeBytes(byteArrayOf(97,98,99)) } }' \
    "$app/android/app/src/main/java/com/example/MainApplication.kt"
  sed -i '/super.onCreate()/a\    java.io.File(filesDir, "rnh-benchmark.bin").outputStream().use { out -> val block = ByteArray(1048576); repeat(64) { out.write(block) } }' \
    "$app/android/app/src/main/java/com/example/MainApplication.kt"
  # Allow the local measurement collector on the emulator loopback in this fixture.
  sed -i 's/android:usesCleartextTraffic="[^"]*"/android:usesCleartextTraffic="true"/' "$app/android/app/src/main/AndroidManifest.xml"
  (
    cd "$app/android"
    for attempt in 1 2 3; do
      if ./gradlew :app:assembleRelease -PreactNativeArchitectures=x86_64 2>&1 | tee "$work/$version-build.log"; then break; fi
      if [[ $attempt == 3 ]] || ! grep -Eiq 'could not resolve|could not (GET|HEAD)|timed out|temporarily unavailable' "$work/$version-build.log"; then exit 1; fi
      sleep 15
    done
  )
done
