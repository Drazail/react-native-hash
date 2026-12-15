# react-native-hash

## Getting started

`$ npm install react-native-hash --save`

---
## Compatibility

Version 4.0.0 supports React Native 0.88.2 and later 0.88 patches, plus React Native 0.89.x, with React 19.3. Expo SDK 58 is verified with React Native 0.88.2.

The JS hash and HMAC functions use the `react-hash` engine. Existing Jest transforms work for the 4.x root API. For the new crypto subpaths, include `react-hash` if your Jest setup transforms dependencies.

## Run the example

From the repository root, run `npm pack`. Copy `example/` to a fresh directory outside this repository, then run the following from the copy:

```sh
npm install --save --package-lock=false /absolute/path/to/react-native-hash-4.0.0.tgz
npm run android
```

For iOS on macOS, install CocoaPods with `bundle install`, run `bundle exec pod install` in the copy's `ios/` directory, and run `npm run ios` from the example. The example demonstrates the JavaScript functions on iOS. For Android file and folder buttons, supply absolute paths the app can read.

## Usage

### Constants

```typescript
HashAlgorithms: Record<string, string>;
```

```typescript
HmacAlgorithms: Record<string, string>;
```

```typescript
Events: Record<string, string>;
```

#### Example

```javascript
import { CONSTANTS } from 'react-native-hash';

const hashAlgorithm = CONSTANTS.HashAlgorithms.sha256;

const hmacAlgorithm = CONSTANTS.HmacAlgorithms.HmacSHA512;

const EventName = CONSTANTS.Events.onBatchReccieved;

```
***
# Cross Platform API

Use `JSHash`, `JSHmac`, and their hooks in Expo Go on SDK 58. For the [native Android methods](#android), install the package before building your Expo development app so Expo can autolink it. The iOS Expo example uses the JavaScript APIs and CocoaPods.

### Opt-in crypto and hooks

Import one algorithm or hook by name. Byte-oriented functions return bytes; use `encodeBytes` for hex or base64.

```javascript
import {sha256} from 'react-native-hash/sha256';
import {encodeBytes} from 'react-native-hash/codecs';
import {useHmacSha256} from 'react-native-hash/hooks/hmac-sha256';

const message = Uint8Array.of(97, 98, 99);
const hex = encodeBytes(await sha256(message), 'hex');

function useSignMessage(key) {
  const [computeHmac, pending, error] = useHmacSha256();
  return {sign: bytes => computeHmac(bytes, key), pending, error};
}
```

The [react-hash 1.0.0 API](https://www.npmjs.com/package/react-hash/v/1.0.0) lists the algorithm, codec, key format, password, encryption, signature and post-quantum imports. Use the same suffix after `react-native-hash/`. Aggregate imports include `/core`, `/aead` and `/hooks`. Individual hooks also have named paths such as `/hooks/useVerifyHmac`. Optional Wasm entry points are `/core/wasm`, `/aead/wasm` and `/hooks/wasm`. Operations that generate random bytes require a secure entropy source in the host.

For the 4.x hook defaults, keep importing `useHash` and `useHmac` from the package root. The versions under `/hooks` follow the shared engine's defaults and require an explicit HMAC key to compute a tag.

#### Secure randomness on mobile

Call `installSecureRandom()` once in the app entry point before generating keys, salts, nonces or random bytes. It supplies `globalThis.crypto.getRandomValues` for the engine and its hooks, and preserves an existing host implementation.

```javascript
// Bare React Native or a development build with the native module linked
import {installSecureRandom} from 'react-native-hash/native/entropy';
import {randomBytes} from 'react-native-hash/random';

installSecureRandom();
const salt = randomBytes(16);
```

In Expo Go, install the SDK-compatible peer with `npx expo install expo-crypto` and use the Expo entry point.

```javascript
import {installSecureRandom} from 'react-native-hash/expo/entropy';
import {generateEd25519KeyPair} from 'react-native-hash/ed25519';

installSecureRandom();
const {privateKey, publicKey} = await generateEd25519KeyPair();
```

An unavailable secure generator raises an error. Deterministic operations such as SHA-256 hashing work without setup.

Linked apps can use Android and Apple crypto providers through the same functions and hooks. Provider selection depends on the operation and OS version. Unsupported profiles use the first-party engine. Prepared AES-GCM keys can be reused until the caller closes them.

```js
import {prepareAesGcmKey} from 'react-native-hash/aes128-gcm';

const prepared = await prepareAesGcmKey(keyBytes);
try {
  const packet = await prepared.encrypt(message, aad);
  const plaintext = await prepared.decryptBuffer(packet, aad);
} finally {
  prepared.close();
}
```

### Files on Android, iOS and Expo Go

Import from `react-native-hash/files` in a linked app. In Expo Go, install `expo-file-system` with `npx expo install expo-file-system` and import the same functions from `react-native-hash/expo/files`. Supply a readable absolute path, a local file URL, or an Android document URI with a current read grant. Directory scans on Android require a readable directory or a tree grant. Expo SDK 58 streams granted Android documents into a temporary app-cache file so providers can supply pipes. Allow free space equal to the document size. The adapter removes its copy when the operation settles.

```js
import {
  hashFile, hashFilesForFolder, hashFilesForFolders, hmacFile, verifyFileHmac,
  hashString, generateHmac, hashUrl,
} from 'react-native-hash/files';

const digest = await hashFile(file, 'SHA-256');
const extended = await hashFile(file, 'SHAKE256', {outputLength: 48});
const batch = await hashFilesForFolder(folder, 'BLAKE3', {extensionFilter: '.txt'});
await hashFilesForFolders([first, second], 'SHA-256', {
  batchSize: 50, delay: 10, signal: controller.signal,
  onBatch: ({results, isFinalBatch}) => updateProgress(results, isFinalBatch),
});
const tag = await hmacFile(file, keyBytes, 'HmacSHA256');
const valid = await verifyFileHmac(file, keyBytes, 'HmacSHA256', tag);
await hashString('abc', 'SHA-256');
await generateHmac('abc', 'key', 'HmacSHA256');
await hashUrl(url, 'GET', headers, 'SHA-256');
```

File digests and tags are lowercase hex. Supported digests are MD5 and SHA-1 for legacy use, SHA-224/256/384/512, SHA-512/224 and SHA-512/256, `keccak` (Keccak-512), SHA3-224/256/384/512, RIPEMD-160, BLAKE2s, BLAKE2b, BLAKE3 and SHAKE128/256. SHAKE requires `outputLength` in bytes. BLAKE2s accepts 1–32 and BLAKE2b accepts 1–64. BLAKE3 defaults to 32. Fixed digests reject length overrides.

Folder scans snapshot eligible paths to report `FilesCount`; metadata memory grows with the tree. Size bounds are exclusive. On Android document trees, suffix filters match the document URI. Providers with opaque IDs may omit the filename extension. A scan returns one aggregate by default. With an explicit batch size it delivers numbered batches to that call's callback and resolves to `null`. Positional 4.x folder calls retain the global `RNHashBatch` event. Device-provider grants and performance are under validation on this branch.

With Expo SDK 58 and `expo-crypto` installed, `react-native-hash/expo/crypto` exposes `digestBytes`, `encrypt` and `decrypt` with the shared engine's signatures. The Expo entry uses the host for MD5, SHA-1, SHA-256/384/512 and AES-128/256-GCM. AES packets contain a 12-byte nonce, ciphertext and a 16-byte tag.

#### Hash Algorithm :

`"MD5" | "SHA-1"| "SHA-224" | "SHA-256" | "SHA-384" | "SHA-512"| "keccak"`

#### HMac Algorithm :

`"HmacMD5" | "HmacSHA1" | "HmacSHA224" | "HmacSHA256" | "HmacSHA384" | "HmacSHA512"`

#### API:

```typescript
JSHash(message: string, algorithm: string):Promise<string>;
```
```typescript
JSHmac(message: string, secret: string, algorithm: string): Promise<string>;
```

#### Example :

```javascript
import { JSHash, JSHmac, CONSTANTS } from "react-native-hash";

JSHash("message", CONSTANTS.HashAlgorithms.sha256)
  .then(hash => console.log(hash))
  .catch(e => console.log(e));

JSHmac("message", "SecretKey", CONSTANTS.HmacAlgorithms.HmacSHA256)
  .then(hash => console.log(hash))
  .catch(e => console.log(e));
```

- keccak implementation defaults to 512 and is not tested against all attack vectors.

check out the [example](example/App.js) for more information.

# React Hooks

Following hooks are available:

```javascript
useHash(
  hashAlgo?: string = "MD5",
  initialMessage?: string = "hello World",
): [
  hashed: string,
  setAlgo: (algo: string) => void,
  setMessage: (message: string) => void
];
```

```javascript
useHmac(
  hmacAlgo?: string = "HmacMD5",
  initialMessage?: string = "hello World",
  initialSecret?: string = "SecretKey",
): [
  hashed: string,
  setAlgo: (algo: string) => void,
  setMessage: (message: string) => void,
  setSecret: (secret: string) => void
];
```
## Usage

```javascript
const [hashedMessage, setHashAlgo, setHashMessage] = useHash();
const [hmac, setHmacAlgo, setHmacMessage, setHmacSecret] = useHmac();
```

The setters update React state. The digest updates on a subsequent render. See the [example app](example/App.js).


***

# Android

#### Hash Algorithm :

`"md2" | "md5" | "sha1" | "sha224" | "sha256" | "sha384" | "sha512"`

#### HMAC Algorithm :

`"HmacMD5" | "HmacSHA1" | "HmacSHA224" | "HmacSHA256" | "HmacSHA384" | "HmacSHA512" | "PBEwithHmacSHA"`
`"PBEwithHmacSHA1" | "PBEwithHmacSHA224" | "PBEwithHmacSHA256" | "PBEwithHmacSHA384" | "PBEwithHmacSHA512"`

#### API

```typescript
hashFile(uri: string, algorithm: string): Promise<string>;
```

```typescript
hashFilesForFolder(uri: string, algorithm: string, minFileSize: number, maxFileSize: number, extensionFilter: string, batchSize: number, delay: number): Promise<HashBatch | null>;
hashFilesForFolders(uris: string[], algorithm: string, minFileSize: number, maxFileSize: number, extensionFilter: string, batchSize: number, delay: number): Promise<HashBatch | null>;

interface HashBatch {
  FilesCount: number;
  isFinalBatch: boolean;
  batchNumber: number;
  results: Record<string, string>;
}
```

- Pass an empty string to skip extension filtering. File sizes must be strictly between the minimum and maximum, in bytes.
- Pass `-1` as `batchSize` to receive one aggregate result. An empty selection resolves with an empty results map.
- In event mode, subscribe to `CONSTANTS.Events.onBatchReccieved` before calling. Batches are numbered from zero. The last batch has `isFinalBatch: true`, including when no files match, and the Promise resolves to `null`. Use a positive size to set the number of files per batch. Modes other than `-1` use at least one file per batch. The delay is measured in milliseconds.
- For legacy callers, passing a file path directly to `hashFilesForFolder` returns the existing single-file envelope, with the digest at `result.results.results`. Use `hashFile` for a string digest.

```typescript
hashUrl(url: string, HTTPMethod: string, headers: Record<string, string>, algorithm: string): Promise<string>;
```

```typescript
hashString(message: string, algorithm: string): Promise<string>;
```

```typescript
generateHmac(message: string, key: string, algorithm: string): Promise<string>;
```

#### Example

```javascript
import RNHash, { CONSTANTS } from "react-native-hash";

RNHash.hashFile("uri", CONSTANTS.HashAlgorithms.sha256)
  .then(hash => console.log(hash))
  .catch(e => console.log(e));

RNHash.hashFilesForFolders(
  ["uri", "anotherUri"],
  CONSTANTS.HashAlgorithms.sha256,
  0,
  1048576,
  ".mp3",
  -1,
  0
)
  .then(batch => console.log(batch))
  .catch(er => console.log(er));

RNHash.hashFilesForFolder(
  "uri",
  CONSTANTS.HashAlgorithms.sha256,
  0,
  1048576,
  ".mp3",
  -1,
  0
)
  .then(batch => console.log(batch))
  .catch(er => console.log(er));

RNHash.hashUrl(
  "url",
  "HTTPMethod",
  { "Content-type": "application/json" },
  CONSTANTS.HashAlgorithms.sha256
)
  .then(hash => console.log(hash))
  .catch(e => console.log(e));

RNHash.hashString("message", CONSTANTS.HashAlgorithms.sha256)
  .then(hash => console.log(hash))
  .catch(e => console.log(e));

RNHash.generateHmac("message", "secretKey", CONSTANTS.HmacAlgorithms.HmacSHA512)
  .then(HMAC => console.log(HMAC))
  .catch(er => console.log(er));
```

check out the [example](example/App.js) for more information.


## Topics

- [documentation](https://github.com/Drazail/react-native-hash/wiki/Documentation)
- [to do](https://github.com/Drazail/react-native-hash/wiki/To-Do)
- [contribution guide](https://github.com/Drazail/react-native-hash/wiki/Contribution-Guide)
- [code of conduct](https://github.com/Drazail/react-native-hash/wiki/Code-of-Conduct)

- all PRs are welcome

[![Package Quality](https://npm.packagequality.com/badge/react-native-hash.png)](https://packagequality.com/#?package=react-native-hash)

---
#### Credits

JSHash and JSHMac functions use some Open Source code snippets. You can find the source code of their open source projects along with license information below. We acknowledge and are grateful to these developers for their contributions to open source.

- Project: crypto-es https://github.com/entronad/crypto-es

- License (MIT) https://github.com/entronad/crypto-es/blob/master/LICENSE

---
