---
title: Files and folders
---

Use `react-native-hash/files` in a linked Android or iOS app. In Expo Go, install `expo-file-system` with `npx expo install expo-file-system` and change the import to `react-native-hash/expo/files`. Both entries expose the same functions.

## Hash a file

In linked Android and iOS builds, a native worker streams the file and computes its digest off the JavaScript thread. Pass a path directly to avoid loading the file into JavaScript memory. In Expo Go, the adapter can use Expo's native file digest for supported local files. Other operations stream chunks through JavaScript.

```js
import { hashFile, hmacFile, verifyFileHmac } from "react-native-hash/files";

async function inspectFile(path, key) {
  const digest = await hashFile(path, "SHA-256");
  const extended = await hashFile(path, "SHAKE256", { outputLength: 48 });
  const tag = await hmacFile(path, key, "HmacSHA256");
  return { digest, extended, tag };
}

async function verifyFile(path, key, expectedTag) {
  return verifyFileHmac(path, key, "HmacSHA256", expectedTag);
}
```

File digests and HMAC tags are lowercase hex. Pass the key as an `ArrayBuffer` or a typed view. Verification accepts the full expected tag as hex or bytes and returns `false` on mismatch.

### Paths and permissions

- Pass an absolute path or a local `file://` URL the app can read.
- On Android, a `content://` document needs a current read grant. A directory scan needs a readable directory or a tree grant.
- Expo SDK 58 copies streamed Android documents into the app cache and removes the copy when the operation settles. Allow free space equal to the document size.

## Filter a folder

```js
import { hashFilesForFolder } from "react-native-hash/files";

async function hashDocuments(folder) {
  const batch = await hashFilesForFolder(folder, "BLAKE3", {
    extensionFilter: ".pdf",
    minFileSize: 0,
    maxFileSize: 1048576,
  });
  return batch.results;
}
```

Scans recurse into subdirectories. This example selects nonempty PDFs smaller than 1 MiB.

- `minFileSize` and `maxFileSize` are exclusive byte bounds. Omit both to include all sizes. A size filter requires the provider to report file sizes.
- `extensionFilter` matches the end of the lowercased name. Supply a lowercase suffix or `""` for all files. Android document trees match the URI, which may contain an opaque ID without an extension.
- `outputLength` applies to each file. See [algorithms](#algorithms).

## Batch results

Omit `batchSize` or use `-1` for one result. For progress updates, pass a positive `batchSize` and an `onBatch` callback. Each scan awaits its own callback and resolves to `null`. The optional `delay` is in milliseconds.

```js
import { hashFilesForFolders } from "react-native-hash/files";

function scan(folders, onBatch) {
  const controller = new AbortController();
  const done = hashFilesForFolders(folders, "SHA-256", {
    batchSize: 50,
    delay: 10,
    signal: controller.signal,
    onBatch,
  });
  return { done, cancel: () => controller.abort() };
}
```

Await `done` for completion. Calling `cancel()` rejects the pending scan. Single-file operations also accept `{ signal }` as their final argument.

```ts
interface HashBatch {
  FilesCount: number;
  batchNumber: number;
  isFinalBatch: boolean;
  results: Record<string, string>;
}
```

`FilesCount` counts matching files across the scan. Paths are collected before hashing, so metadata memory grows with the tree. Batch numbers start at zero. Each `results` map contains paths or URIs and their hex digests. An empty scan still produces one final batch with an empty map.

The positional overloads retain the [4.x batch event](api.md#batch-events).

## Text and URLs

```js
import { hashString, generateHmac, hashUrl } from "react-native-hash/files";

async function inspectResponse(url, secret) {
  const digest = await hashUrl(url, "GET", { Accept: "application/json" }, "SHA-256");
  const local = await hashString("hello", "SHA-256");
  const tag = await generateHmac("hello", secret, "HmacSHA256");
  return { digest, local, tag };
}
```

`hashUrl` hashes the HTTP response body. `generateHmac` takes a string key. Choose a digest with a default output length for text and URLs.

## Algorithms

- Fixed digests — `MD5`, `SHA-1`, `SHA-224`, `SHA-256`, `SHA-384`, `SHA-512`, `SHA-512/224`, `SHA-512/256`, `keccak`, `SHA3-224`, `SHA3-256`, `SHA3-384`, `SHA3-512`, `RIPEMD-160`. Omit `outputLength`.
- Variable digests — `BLAKE2s` accepts 1–32 bytes, `BLAKE2b` accepts 1–64, and `BLAKE3` defaults to 32. `SHAKE128` and `SHAKE256` require `outputLength` in bytes.
- File HMAC — `HmacMD5`, `HmacSHA1`, `HmacSHA224`, `HmacSHA256`, `HmacSHA384`, `HmacSHA512`, `HmacSHA3`, `HmacRIPEMD160`, `HMAC-SHA3-256`, `HMAC-SHA3-512`.

`keccak` and `HmacSHA3` use Keccak-512. Use explicit `SHA3-*` and `HMAC-SHA3-*` names for FIPS SHA-3. Reserve MD5 and SHA-1 for legacy compatibility. Folder operations compute digests. HMAC and verification operate on individual files.
