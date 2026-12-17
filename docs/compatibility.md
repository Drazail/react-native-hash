# Compatibility and migration

[README](../README.md) · [3.x and 4.x comparison](3.x-vs-4.x.md) · [Setup](setup.md)

## Release support

| react-native-hash | Status | Upgrade advice |
| --- | --- | --- |
| 4.1.x | Long-term support (LTS) | Install with `npm install react-native-hash@lts`. The checks below use 4.1.0. |
| 4.0.0 | Deprecated | Keep the root imports. Check Metro before switching to 4.1.0. |
| 3.0.3 | End-of-life | Remains installable without a deprecation warning. Plan a native rebuild. |
| Earlier than 3.0.3 | Deprecated | Review the [feature comparison](3.x-vs-4.x.md) and upgrade to 4.1.x. |

## React Native compatibility

The published 4.1.0 peer ranges are React Native `^0.88.2 || ^0.89.0` and React `^19.3.0`. The two older configurations below were checked independently of those ranges. Keep React paired with your app's React Native release.

| React Native | React | Metro | Configuration for react-native-hash 4.1.0 |
| --- | --- | --- | --- |
| 0.79.0 | 19.0.0 | 0.82.0 | Default React Native Metro configuration |
| 0.72.17 | 18.2.0 | 0.76.9 | Enable package exports for the root import. Also disable inline requires for the tested byte and file imports. |

[React Native 0.72 introduced opt-in package exports](https://reactnative.dev/blog/2023/06/21/package-exports-support). [React Native 0.79 enables them by default](https://reactnative.dev/blog/2025/04/08/react-native-0.79). The resolver setting is independent of the React hooks API.

### Metro on React Native 0.72

With Metro defaults, 4.0.0's root import resolves, but 4.1.0 cannot resolve `react-native-hash/mobile/classic`. Enabling exports fixes the root import. With that change alone, the separate `/sha256` entry compiled but threw a `TypeError` when loaded without Expo Crypto. This configuration passed both checks on Android and iOS bundles.

Merge these settings into the app's `metro.config.js`. Preserve any existing resolver or transformer customizations.

```js
const { getDefaultConfig, mergeConfig } = require("@react-native/metro-config");

module.exports = mergeConfig(getDefaultConfig(__dirname), {
  resolver: { unstable_enablePackageExports: true },
  transformer: {
    getTransformOptions: async () => ({
      transform: { experimentalImportSupport: false, inlineRequires: false },
    }),
  },
});
```

Restart Metro with `npx react-native start --reset-cache`. Disabling inline requires changes when modules load across the app. If you only import the root package, start with the resolver setting alone.

### What the checks cover

The [compatibility workflow](https://github.com/Drazail/react-native-hash/actions/runs/50058252220) uses the published 4.1.0 package. It builds React Native bundles for Android and iOS and compiles them to Hermes bytecode. A separate Node VM run skips native startup and checks SHA-256, HMAC-SHA-256, a byte digest, and the presence of the root hooks and `hashFile`.

Both React Native CLIs detected the Android package and iOS podspec in local checks. Separate React renderer tests verified the initial and updated `useHash` and `useHmac` results with a mocked native bridge.

The native jobs assemble an Android debug library (minimum API 24, x86_64) and compile the Objective-C, C and Swift sources for the iOS 15.1 simulator target. These checks do not run an app on a device. Verify native calls, file permissions and your selected algorithms in a release build. Expo SDK 58 has [separate setup instructions](setup.md#expo-go).

## Migrate from 3.x or 4.0.0

1. **Choose the package and React Native versions.** Install `react-native-hash@4.1.0` in a branch of your app. npm can reject the older React and React Native pairs above because of the published peers. The test fixture uses `npm install --legacy-peer-deps react-native-hash@4.1.0` in an isolated project. That flag ignores all peer conflicts, so review your dependency tree before using it in an app.
2. **Keep the root API.** Existing imports of `JSHash`, `JSHmac`, `CONSTANTS`, `useHash`, `useHmac`, and the default `RNHash` can stay. Keep the same algorithm names and argument order to preserve existing digests. Pass your own secret to `useHmac`. The root hook retains the public default key. The separate `/hooks` version waits for a secret.
3. **Check TypeScript callers.** The 3.0.3 declarations reversed two hook setters. At runtime the order has always been `[digest, setAlgorithm, setMessage]`, with `setSecret` fourth for HMAC. In 4.x the setters return `void`. Read the digest on a subsequent render. It can be `undefined` initially.
4. **Rebuild the native app.** Set the iOS deployment target to at least 15.1, install pods, then rebuild Android and iOS. Both 3.0.3 and 4.0.0 shipped only a sample iOS module. Version 4.1.0 provides the hashing methods. Follow [setup](setup.md#react-native) before calling them.
5. **Verify existing data.** Compare a digest and an HMAC against known values from your app. For a quick check, `await JSHash("abc", "SHA-256")` should return `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad`. Test a readable file and an empty folder on each platform you ship.

### Moving a folder scan to the 4.1 API

Keep the positional calls for existing code. With `batchSize: -1` you get an aggregate result. With positive batch sizes, read the global `RNHashBatch` events and expect the promise to resolve to `null`. The 4.x types now express this distinction.

For separate progress handlers on concurrent scans, move the same filters to [`/files`](files.md#batch-results). This example selects nonempty PDFs smaller than 1 MiB.

```js
import RNHash from "react-native-hash";
import { hashFilesForFolder } from "react-native-hash/files";

// Existing positional call. Subscribe to RNHashBatch before calling it.
function scanLegacy(folder) {
  return RNHash.hashFilesForFolder(folder, "SHA-256", 0, 1048576, ".pdf", 50, 0);
}

// 4.1. Each call owns its callback and cancellation signal.
function scan(folder, onBatch, signal) {
  return hashFilesForFolder(folder, "SHA-256", {
    minFileSize: 0, maxFileSize: 1048576, extensionFilter: ".pdf",
    batchSize: 50, onBatch, signal,
  });
}
```

Remove the global listener when switching to the callback form. Handle the final batch even when `FilesCount` is zero. For a single file use `hashFile` directly.
