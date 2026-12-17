---
title: Setup
---

For 4.1.1, use React Native 0.72.17 through 0.87.x, 0.88.2 through 0.88.x, or 0.89.x with the React version your app requires. See [compatibility and migration](compatibility.md) for installation from source and Metro settings before 0.79. Expo SDK 58 is tested with React Native 0.88.2.

## Installation

The file, crypto, and Expo imports require 4.1.0 or later.

```sh
npm install react-native-hash
```

## Coding agents

Run `npx skills add Drazail/react-native-hash --skill react-native-hash` for project discovery, or point your agent to `node_modules/react-native-hash/.AGENT`. It links to the [react-native-hash skill](https://github.com/Drazail/react-native-hash/blob/master/.agents/skills/react-native-hash/SKILL.md), which covers Metro configuration, upgrades, React hooks, native and Expo imports, file permissions, secure randomness and tests.

If your agent discovers project skills, copy `node_modules/react-native-hash/.agents/skills/react-native-hash/` into your project's `.agents/skills/` directory. Refresh the copy when you upgrade the package.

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

The 4.x root API works with existing transforms. If Jest transforms dependencies, include `react-hash` alongside `react-native-hash` for the crypto imports. See the [repository configuration](https://github.com/Drazail/react-native-hash/blob/master/package.json).

## Run the example

From the repository root, run `npm pack`. Copy [`example/`](https://github.com/Drazail/react-native-hash/tree/4.1.1/example) outside the repository. In the copy, install the tarball using the filename printed by npm.

```sh
npm install --save --package-lock=false /absolute/path/to/react-native-hash-4.1.1.tgz
npm run android
```

On macOS, run `bundle install` in the copy, `bundle exec pod install` in its `ios/` directory, then `npm run ios` from the copy. Supply readable paths for the [example app](https://github.com/Drazail/react-native-hash/blob/4.1.1/example/App.js) file and folder buttons.
