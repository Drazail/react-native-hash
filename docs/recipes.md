# Common tasks with react-native-hash

Run `npm install react-native-hash` and check [React Native and Metro compatibility](compatibility.md#react-native-compatibility). In a linked app, follow [native setup](setup.md#react-native) before calling native methods.

## Calculate SHA-256 in Expo Go

Hashing text works in Expo Go without a custom native build. This example returns lowercase hex.

```js
import { JSHash } from "react-native-hash";

export function sha256Text(text) {
  return JSHash(text, "SHA-256");
}
```

For a value that changes as the user types, see [useHash](api.md#react-hooks).

## Hash a file on Android or iOS

Use the linked file adapter for a readable local path or a granted Android document URI.

```js
import { hashFile } from "react-native-hash/files";

export function sha256File(path) {
  return hashFile(path, "SHA-256");
}
```

In Expo Go run `npx expo install expo-file-system` and change the import to `react-native-hash/expo/files`. See [paths and permissions](files.md#paths-and-permissions) for Android tree grants and cache use.

## Verify a file HMAC

Supply a byte key and the full expected tag as bytes or hex. Use the same adapter as the original file read.

```js
import { verifyFileHmac } from "react-native-hash/files";

export function verifyDownload(path, key, expectedTag) {
  return verifyFileHmac(path, key, "HmacSHA256", expectedTag);
}
```

A mismatch returns `false`. Handle file access errors separately. For many files use [folder batches and cancellation](files.md#batch-results).

## Set up AES-GCM in a linked app

Install secure randomness once at app startup before generating keys or encrypting. Use the [Expo entropy installer](crypto.md#expo-go) instead in Expo Go.

```js
import { installSecureRandom } from "react-native-hash/native/entropy";

installSecureRandom();
```

Follow the [AES-GCM example](crypto.md#aes-gcm) to encrypt bytes and release the prepared key handle.
