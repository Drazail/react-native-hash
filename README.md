# react-native-hash

## Getting started

`$ npm install react-native-hash --save`

---
## Compatibility

This checkout supports React Native 0.88.2+ in the 0.88 series and React Native 0.89.x with React 19.3. Expo SDK 58 uses React Native 0.88.2. The published 3.0.3 package declares React Native 0.70.x. For the compatibility candidate, build and install a tarball from this checkout.

## Run the example

From the repository root, run `npm pack`. Copy `example/` to a fresh directory outside this repository, then run the following from the copy:

```sh
npm install --save --package-lock=false /absolute/path/to/react-native-hash-3.0.3.tgz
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

#### Hashing files and urls are only supported on android at this point

### Todo

- SHA-3
- other Keccak lengths

### Status

|                        | iOS                | Android            | windows            |
| ---------------------- | ------------------ | ------------------ | ------------------ |
| hash local files       | :x:                | :heavy_check_mark: | :x:                |
| hash network assets    | :x:                | :heavy_check_mark: | :x:                |
| hash network responses | :x:                | :heavy_check_mark: | :x:                |
| hash bundle assets     | :x:                | :x:                | :x:                |
| hash strings           | :heavy_check_mark: | :heavy_check_mark: | :heavy_check_mark: |
| HMAC                   | :heavy_check_mark:                | :heavy_check_mark: | :heavy_check_mark:     |



- all PRs are welcome

[![Package Quality](https://npm.packagequality.com/badge/react-native-hash.png)](https://packagequality.com/#?package=react-native-hash)

---
#### Credits

JSHash and JSHMac functions use some Open Source code snippets. You can find the source code of their open source projects along with license information below. We acknowledge and are grateful to these developers for their contributions to open source.

- Project: crypto-es https://github.com/entronad/crypto-es

- License (MIT) https://github.com/entronad/crypto-es/blob/master/LICENSE

---
