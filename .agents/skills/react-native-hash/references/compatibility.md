# API and package compatibility

Trace public imports through the installed package's export map, declarations and implementation. Use the app's actual lockfile and build type.

## Install or upgrade

- Read `docs/compatibility.md` for the tested React and Metro pairs. Keep the React version required by the app's React Native release. Version 4.1.1 expands support to 0.72.17–0.87.x, 0.88.2–0.88.x and 0.89.x. Check the installed version if npm reports that React 19.3 is required.
- On 0.72.17 through 0.78.x, merge `resolver.unstable_enablePackageExports: true` into the existing Metro config. On 0.72.x, also disable inline requires for byte and file imports using the transformer example in the compatibility guide. Restart Metro with `npx react-native start --reset-cache`. On 0.79 and newer supported releases, keep the default exports setting.
- In a linked app, install iOS pods, use an iOS deployment target of at least 15.1 and rebuild the app after native changes. Check autolinking if the JS fallback works but native calls fail. See `docs/setup.md` for Expo development builds and Jest transforms.
- For 3.x and 4.0.0 migrations, preserve existing root imports, algorithm names, argument order and saved digest formats. Review `docs/3.x-vs-4.x.md` before changing call sites. The 3.0.3 hook types reversed two setters.

## Files and Expo

- Use `react-native-hash/files` in a linked app. In Expo Go, use `react-native-hash/expo/files` with `npx expo install expo-file-system`. For `/expo/crypto` or `/expo/entropy`, use `npx expo install expo-crypto`. Check the optional peers for your SDK. Expo Go can use the root JS functions and hooks without the native RNHash module.
- Pass a readable absolute path or local `file://` URL. Android `content://` documents need a read grant and directory scans need a tree grant. Use `verifyFileHmac(path, key, algorithm, expectedTag)` with a byte key and full tag. See `docs/files.md` for filters, permissions and Expo cache use.
- In `/files`, omit `batchSize` or use `-1` for one result. Positive sizes deliver batches through the per-call `onBatch` and resolve to `null`. Pass a separate abort signal per scan. Preserve the global `RNHashBatch` listener for legacy positional calls until migrating to callbacks.

## Changing the package

- Preserve root exports, promise behavior, algorithm aliases, encodings, setter order and legacy event shapes. Update the matching declarations, documentation and tests for new behavior.
- Edit the entry generators in `scripts/build-crypto-entries.cjs` and `scripts/mobile-entries.cjs` for generated subpaths. Regenerate with `npm run prepare`. Keep native imports usable with Expo peers absent, and keep the JavaScript fallback loadable with the native module absent.
- Keep file reads bounded. Route progress and cancellation to the right caller and settle each promise once, including empty scans. Clean up streams, listeners, temporary files and bridge records on completion, errors and cancellation.
- Pack the package once for consumer tests. Check the same tarball in clean apps with scripts disabled, confirm declarations with TypeScript and bundle the affected paths for both platforms. The version pairs and Metro probe live in `scripts/compatibility/` in the repository.
