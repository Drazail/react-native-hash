# Setup

[react-native-hash](../README.md) · [Files and folders](files.md) · [Cryptography](crypto.md)

The published 4.1.0 peer ranges are React Native `^0.88.2 || ^0.89.0` and React `^19.3.0`. Expo SDK 58 is tested with React Native 0.88.2. For React Native 0.72 or 0.79, see [compatibility and migration](compatibility.md) before installing.

## Installation

The file, crypto, and Expo imports require 4.1.0 or later.

```sh
npm install react-native-hash
```

## React Native

Android and iOS autolink the native module. Install the iOS pods on macOS, then rebuild the app.

```sh
cd ios
bundle exec pod install
```

Use [`react-native-hash/files`](files.md) for file operations. For key generation and encryption, [set up secure randomness](crypto.md#secure-randomness) at app startup.

## Expo Go

`JSHash`, `JSHmac`, and their hooks work in Expo Go. Install the SDK-compatible peer for each optional feature.

- For `react-native-hash/expo/files`, run `npx expo install expo-file-system`.
- For `react-native-hash/expo/crypto` and `react-native-hash/expo/entropy`, run `npx expo install expo-crypto`.

## Expo development builds

Install the package before building so Expo can autolink it. Rebuild the native app when adding the module.

```sh
npx expo run:android
# On macOS
npx expo run:ios
```

Use the linked React Native imports in the new build.

## Jest

The 4.x root API works with existing transforms. If Jest transforms dependencies, include `react-hash` alongside `react-native-hash` for the crypto imports. See the [repository configuration](../package.json).

## Run the example

From the repository root, run `npm pack`. Copy [`example/`](https://github.com/Drazail/react-native-hash/tree/4.1.0/example) outside the repository. In the copy, install the tarball using the filename printed by npm.

```sh
npm install --save --package-lock=false /absolute/path/to/react-native-hash-4.1.0.tgz
npm run android
```

On macOS, run `bundle install` in the copy, `bundle exec pod install` in its `ios/` directory, then `npm run ios` from the copy. Supply readable paths for the [example app](https://github.com/Drazail/react-native-hash/blob/4.1.0/example/App.js) file and folder buttons.
