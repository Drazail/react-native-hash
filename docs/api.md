# Strings and hooks

[react-native-hash](../README.md) · [Files and folders](files.md) · [Cryptography](crypto.md)

## Hash and authenticate text

```js
import { CONSTANTS, JSHash, JSHmac } from "react-native-hash";

JSHash("hello", CONSTANTS.HashAlgorithms.sha256).then(console.log);

function signMessage(message, secret) {
  return JSHmac(message, secret, CONSTANTS.HmacAlgorithms.HmacSHA256);
}
```

Both functions return promises for lowercase hex strings. Pass a private secret for HMAC.

- `JSHash(message, algorithm)` accepts `MD5`, `SHA-1`, `SHA-224`, `SHA-256`, `SHA-384`, `SHA-512`, and `keccak` (Keccak-512).
- `JSHmac(message, secret, algorithm)` accepts `HmacMD5`, `HmacSHA1`, `HmacSHA224`, `HmacSHA256`, `HmacSHA384`, and `HmacSHA512`.

Use MD5 and SHA-1 only for legacy compatibility. `CONSTANTS` also contains legacy provider names such as `MD2`, `HmacKeccak`, and `PBEwithHmac*`. The two string functions reject those names. For standardized SHA-3, use [the crypto imports](crypto.md#algorithm-imports).

## React hooks

```jsx
import { useHash, useHmac } from "react-native-hash";

function useMessage(initialText, secret) {
  const [digest, setHashAlgorithm, setText] = useHash("SHA-256", initialText);
  const [tag, setMacAlgorithm, setMacText, setSecret] =
    useHmac("HmacSHA256", initialText, secret);

  function setMessage(text) {
    setText(text);
    setMacText(text);
  }

  return { digest, tag, setMessage, setSecret, setHashAlgorithm, setMacAlgorithm };
}
```

Initial arguments apply on mount. Setters return `void`. Results start as `undefined` and update on a later render.

The 4.x root defaults are `useHash("MD5", "hello World")` and `useHmac("HmacMD5", "hello World", "SecretKey")`. The default key is public. Supply your own secret for authentication. The [`/hooks` entry](crypto.md#hooks) waits for an explicit secret.

## Native methods

In a linked Android or iOS build, the default export is the `RNHash` native module. Use the [Expo file adapter](files.md) in Expo Go.

```js
import RNHash from "react-native-hash";

async function inspect(file, folder, otherFolder, url, secret) {
  const digest = await RNHash.hashFile(file, "SHA-256");
  const text = await RNHash.hashString("hello", "SHA-256");
  const tag = await RNHash.generateHmac("hello", secret, "HmacSHA256");
  const remote = await RNHash.hashUrl(url, "GET", {}, "SHA-256");
  const tracks = await RNHash.hashFilesForFolder(
    folder, "SHA-256", 0, 1048576, ".mp3", -1, 0
  );
  const allTracks = await RNHash.hashFilesForFolders(
    [folder, otherFolder], "SHA-256", 0, 1048576, ".mp3", -1, 0
  );
  return { digest, text, tag, remote, tracks, allTracks };
}
```

The positional folder arguments are `path` or `paths`, `algorithm`, `minFileSize`, `maxFileSize`, `extensionFilter`, `batchSize`, and `delay`. The example selects nonempty MP3s smaller than 1 MiB. Use `""` for all suffixes. Size bounds are exclusive.

## Batch events

Pass `-1` for one [aggregate result](files.md#batch-results). Other batch sizes use at least one file per event and resolve to `null`. Subscribe before starting the scan. The event name retains the original spelling `CONSTANTS.Events.onBatchReccieved` (`RNHashBatch`).

```js
import { DeviceEventEmitter } from "react-native";
import RNHash, { CONSTANTS } from "react-native-hash";

async function scan(folder, onBatch) {
  const subscription = DeviceEventEmitter.addListener(
    CONSTANTS.Events.onBatchReccieved, onBatch
  );
  try {
    await RNHash.hashFilesForFolder(folder, "SHA-256", -1, 1048576, "", 50, 10);
  } finally {
    subscription.remove();
  }
}
```

The event is global. Use [per-call callbacks](files.md#batch-results) for overlapping scans. Passing one file to `hashFilesForFolder` retains the historical `result.results.results` shape. Use `hashFile` for a digest string.
