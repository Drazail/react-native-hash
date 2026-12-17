---
name: react-native-hash
description: Use react-native-hash to hash files and folders on Android or iOS, calculate SHA-256 in Expo Go, verify file HMACs, set up AES-GCM, migrate 3.x hooks or troubleshoot React Native Metro and native linking.
---

# React Native Hash

## Using the package

See the [online documentation](https://react-native-hash.docs7.io/) and [guide for coding agents](https://react-native-hash.docs7.io/agents).

Check the app's lockfile, installed export map and declarations. The installed `docs/` directory matches that package. These links point to the 4.1.2 source release.

- Start with [setup](https://github.com/Drazail/react-native-hash/blob/4.1.2/docs/setup.md) for native linking, Expo and Jest. Read [compatibility and migration](https://github.com/Drazail/react-native-hash/blob/4.1.2/docs/compatibility.md) for React pairs and Metro settings. For a 3.x app, consult the [feature comparison](https://github.com/Drazail/react-native-hash/blob/4.1.2/docs/3.x-vs-4.x.md).
- Use the [text and hook API](https://github.com/Drazail/react-native-hash/blob/4.1.2/docs/api.md) for legacy callers, [crypto imports](https://github.com/Drazail/react-native-hash/blob/4.1.2/docs/crypto.md) for bytes, providers and keys, and [files and folders](https://github.com/Drazail/react-native-hash/blob/4.1.2/docs/files.md) for permissions, filters and batch behavior.

## Select an API

- **Text** — Import `JSHash(message, algorithm)` or `JSHmac(message, secret, algorithm)` from `react-native-hash`. Await a lowercase hex string. Use `SHA-256` or `HmacSHA256` for typical new calls. Preserve legacy `keccak` as Keccak-512. Standard SHA-3 has its own algorithm imports. See `docs/api.md` for accepted names.
- **Root hooks** — `useHash(algorithm, message)` returns `[digest, setAlgorithm, setMessage]`. `useHmac(algorithm, message, secret)` adds `setSecret` fourth. Initial inputs apply on mount. Setters return void and results can be undefined until a later render. Always supply a private HMAC secret because the root default is public.
- **Bytes** — Prefer a specific path such as `react-native-hash/sha256`. Preserve the typed view's offset and length. Use `/codecs` to convert UTF-8, hex or Base64 explicitly. See `docs/crypto.md` for `/core`, `/aead` and opt-in Wasm entries.
- **Byte hooks** — Use `/hooks/sha256` for `[digest, setMessage]` with a fresh input view. Action hooks such as `useHmacSha256` return `[run, pending, error]`. Await each call's promise in its event handler. Status follows the latest invocation.
- **Randomness** — Before generating keys, salts or nonces, call `installSecureRandom()` once from `/native/entropy` in a linked app or `/expo/entropy` in Expo Go. Handle missing secure entropy as a failure. Plain hashing needs no randomness setup. Close prepared key handles in `finally`. Keep associated data identical when encrypting and decrypting.
- **Files and Expo** — Use `react-native-hash/files` in a linked app and `react-native-hash/expo/files` with `expo-file-system` in Expo Go. Use `expo-crypto` with the Expo crypto and entropy adapters. See [compatibility](references/compatibility.md) for installation, permissions and batch lifetimes.

## Changing the package

Keep the main module stateless and function-oriented. Isolate input, keys, buffers, progress and cancellation per operation. Preserve public behavior across native and JavaScript providers. The shared engine comes from `react-hash`. Choose a public algorithm subpath to limit bundling and opt into Wasm through documented entries.

- For app upgrades, generated entries, TypeScript and packaging, follow [API and package compatibility](references/compatibility.md).
- For hooks, crypto profiles, native providers or release checks, follow [interoperability and verification](references/verification.md).
- For benchmark or backend selection claims, follow [runtime measurement](references/performance.md).
