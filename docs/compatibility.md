---
title: Compatibility and migration
---

## Release support

| react-native-hash | Status | Upgrade advice |
| --- | --- | --- |
| 4.1.x | Long-term support (LTS) | Use [4.1.2](#install-412) for the wider React Native peer range. |
| 4.0.0 | Deprecated | Keep the root imports. Check Metro before switching to 4.1.x. |
| 3.x | End-of-life | npm warns on install. [Check hook setters and rebuild](#migrate-from-3x-or-400). |
| Earlier than 3.x | Deprecated | Review the [feature comparison](3.x-vs-4.x.md) and upgrade to 4.1.x. |

<a id="install-411"></a>
<a id="install-412"></a>

## Install 4.1.2

Install with `npm install react-native-hash@4.1.2` and verify with `npm ls react-native-hash`. Follow the [native setup steps](setup.md#react-native).

To build from source instead, use the GitHub tag in a separate directory. The package's prepare script generates the crypto imports.

```sh
git clone --depth 1 --branch 4.1.2 https://github.com/Drazail/react-native-hash.git
cd react-native-hash
npm pack
```

In your app, run `npm install /absolute/path/to/react-native-hash-4.1.2.tgz`. Keep the tarball accessible to other developers and CI if the lockfile points to it. Follow the [native setup steps](setup.md#react-native) after installation.

## React Native compatibility

Versions 4.1.1 and 4.1.2 accept React `^18.2.0 || ^19.0.0` and React Native `>=0.72.17 <0.88.0 || ^0.88.2 || ^0.89.0`. Use the React version required by your React Native release. React Native 0.88.0 and 0.88.1 remain outside the supported range. Version 4.1.0 declared React `^19.3.0` and React Native `^0.88.2 || ^0.89.0`.

The matrix checks one patch per minor. These React versions are the tested pairs.

| React Native tested | React | Metro | Settings |
| --- | --- | --- | --- |
| 0.72.17 | 18.2.0 | 0.76.9 | [Enable exports and disable inline requires](#metro-on-react-native-072) |
| 0.73.0, 0.74.0 | 18.2.0 | 0.80.12 | [Enable exports](#metro-on-react-native-073-to-078) |
| 0.75.0 | 18.3.1 | 0.80.12 | Enable exports |
| 0.76.0, 0.77.0 | 18.3.1 | 0.81.5 | Enable exports |
| 0.78.0 | 19.0.0 | 0.81.5 | Enable exports |
| 0.79.0 | 19.0.0 | 0.82.0 | Default |
| 0.80.0 | 19.1.0 | 0.82.2 | Default |
| 0.81.0 | 19.1.0 | 0.83.1 | Default |
| 0.82.0 | 19.1.1 | 0.83.1 | Default |
| 0.83.0 | 19.2.0 | 0.83.3 | Default |
| 0.84.0 | 19.2.3 | 0.83.3 | Default |
| 0.85.0, 0.86.0, 0.87.0 | 19.2.3 | 0.84.0, 0.84.3, 0.87.0 respectively | Default |
| 0.88.2, 0.89.0 | 19.3.0 | 0.87.1, 0.88.0 respectively | Default |

[React Native 0.72 introduced opt-in package exports](https://reactnative.dev/blog/2023/06/21/package-exports-support). [React Native 0.79 enables them by default](https://reactnative.dev/blog/2025/04/08/react-native-0.79). The resolver setting is independent of the React hooks API.

<a id="metro-on-react-native-073-to-078"></a>

### Metro on React Native 0.73 to 0.78

Merge the resolver setting into your app's `metro.config.js`. Keep existing transformer options.

```js
const { getDefaultConfig, mergeConfig } = require("@react-native/metro-config");

module.exports = mergeConfig(getDefaultConfig(__dirname), {
  resolver: { unstable_enablePackageExports: true },
});
```

Restart Metro with `npx react-native start --reset-cache`.

<a id="metro-on-react-native-072"></a>

### Metro on React Native 0.72

With Metro defaults, the 4.0.0 root import resolves, but 4.1.x cannot resolve `react-native-hash/mobile/classic`. Enabling exports fixes the root import. With that change alone, the separate `/sha256` entry compiled but threw a `TypeError` when loaded without Expo Crypto. This configuration passed both checks on Android and iOS bundles.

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

The [compatibility workflow](https://github.com/Drazail/react-native-hash/actions/workflows/older-react-native.yml) installs the packed source with strict peer checks. The test apps pin the matching `@react-native/virtualized-lists` dependency to prevent npm from pulling in a newer React Native through its wildcard peer. The workflow builds React Native bundles for Android and iOS and compiles them to Hermes bytecode. A separate Node VM run skips native startup and checks SHA-256, HMAC-SHA-256, a byte digest, and the presence of the root hooks and `hashFile`.

On 0.72.17 and 0.79.0, the React Native CLIs detected the Android package and iOS podspec in local checks. Separate React renderer tests verified the initial and updated `useHash` and `useHmac` results with a mocked native bridge.

The native jobs assemble an Android debug library (minimum API 24, x86_64) and compile the Objective-C, C and Swift sources for the iOS 15.1 simulator target. These checks do not run an app on a device. Verify native calls, file permissions and your selected algorithms in a release build. Expo SDK 58 has [separate setup instructions](setup.md#expo-go).

<a id="migrate-from-3x-or-400"></a>

## Migrate from 3.x or 4.0.0

1. **Choose the package and React Native versions.** [Install 4.1.2](#install-412) in a branch of your app. Check your React version and apply the Metro settings above before starting the bundler.
2. **Keep the root API.** Existing imports of `JSHash`, `JSHmac`, `CONSTANTS`, `useHash`, `useHmac`, and the default `RNHash` can stay. Keep the same algorithm names and argument order to preserve existing digests. Pass your own secret to `useHmac`. The root hook retains the public default key. The separate `/hooks` version waits for a secret.
3. **Check TypeScript callers.** The 3.0.3 declarations reversed two hook setters. At runtime the order has always been `[digest, setAlgorithm, setMessage]`, with `setSecret` fourth for HMAC. In 4.x the setters return `void`. Read the digest on a subsequent render. It can be `undefined` initially.
4. **Rebuild the native app.** Set the iOS deployment target to at least 15.1, install pods, then rebuild Android and iOS. Both 3.0.3 and 4.0.0 shipped only a sample iOS module. Version 4.1.x provides the hashing methods. Follow [setup](setup.md#react-native) before calling them.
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
