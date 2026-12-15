# Cryptography

[react-native-hash](../README.md) · [Setup](setup.md) · [Strings and hooks](api.md)

## Algorithm imports

The crypto entries follow [react-hash](https://github.com/Drazail/react-hash). Replace the `react-hash/` prefix with `react-native-hash/` for the same algorithm or hook. Import one algorithm to limit what the bundler loads.

```js
import { sha256 } from "react-native-hash/sha256";
import { decodeBytes, encodeBytes } from "react-native-hash/codecs";

async function hashText(text) {
  const message = decodeBytes(text, "utf8");
  return encodeBytes(await sha256(message), "hex");
}
```

Use `ArrayBuffer` or a view over the bytes you want to process. The codecs support `utf8`, `hex`, `base64`, and `base64url`.

- `/core` — digests, HMAC, key derivation, passwords, signatures, key agreement, HPKE, and authenticated streams.
- `/aead` — AES-GCM, ChaCha20-Poly1305, and XChaCha20-Poly1305.
- `/hooks` — React hooks for the shared engine.
- `/core/wasm`, `/aead/wasm`, and `/hooks/wasm` — optional WebAssembly with a JavaScript fallback.
- `/crypto-react` — legacy algorithms and encoders.

The [shared API reference](https://github.com/Drazail/react-hash/blob/1.1.0/docs/algorithms.md) lists individual paths, including SHA-3, BLAKE3, Argon2id, Ed25519, RSA, ML-KEM, ML-DSA, and SLH-DSA.

## Hooks

```jsx
import { useSha256 } from "react-native-hash/hooks/sha256";
import { useHmacSha256 } from "react-native-hash/hooks/hmac-sha256";

function useMessage(initialBytes) {
  const [digest, setMessage] = useSha256(initialBytes);
  const [sign, pending, error] = useHmacSha256();
  return { digest, setMessage, sign, pending, error };
}
```

Digest hooks return `[digest, setMessage]`. Supply a new byte view to update the digest. Action hooks return `[run, pending, error]`. Call `await sign(message, key)` from an event handler. Each call returns its own promise. Status reflects the latest call.

Import a single named hook from a path such as `react-native-hash/hooks/useVerifyHmac`. The `useHmac` hook from `react-native-hash/hooks` waits for a secret. The [root hooks](api.md#react-hooks) retain the 4.x defaults.

## Secure randomness

Call `installSecureRandom()` once at startup before generating keys, salts, nonces, or random bytes. It preserves an existing `crypto.getRandomValues` and throws if a secure source is unavailable. Hashing a message requires no setup.

### Linked Android or iOS app

```js
import { installSecureRandom } from "react-native-hash/native/entropy";
import { randomBytes } from "react-native-hash/random";

installSecureRandom();
const salt = randomBytes(16);
```

### Expo Go

Install `expo-crypto` with `npx expo install expo-crypto`.

```js
import { installSecureRandom } from "react-native-hash/expo/entropy";
import { generateEd25519KeyPair } from "react-native-hash/ed25519";

installSecureRandom();

async function createSigner() {
  const { privateKey, publicKey } = await generateEd25519KeyPair();
  return { privateKey, publicKey };
}
```

## Native providers

Linked apps can use Android and Apple providers through the same functions and hooks. Selection depends on the operation, input, and OS version. The shared engine handles unsupported profiles. File operations use the [file adapters](files.md).

### AES-GCM

After setting up secure randomness, prepare a key for repeated use. A fixed algorithm import selects the profile.

```js
import { generateKey, prepareAesGcmKey } from "react-native-hash/aes128-gcm";

async function roundTrip(message) {
  const aes = await prepareAesGcmKey(generateKey());
  try {
    const packet = await aes.encrypt(message);
    return await aes.decrypt(packet);
  } finally {
    aes.close();
  }
}
```

`aes.decrypt(packet)` returns a `Uint8Array`. Use `await aes.decryptBuffer(packet)` for an `ArrayBuffer`. Supply the same optional associated data when encrypting and decrypting.

### Expo Crypto

With `expo-crypto` installed, `/expo/crypto` can use the host for MD5, SHA-1, SHA-256/384/512, and AES-128/256-GCM. AES packets contain a 12-byte nonce, ciphertext, and a 16-byte tag.

```js
import {
  digestBytes, encrypt, decrypt, prepareAesGcmKey,
} from "react-native-hash/expo/crypto";

async function roundTrip(key, message) {
  const digest = await digestBytes(message, "SHA-256");
  const packet = await encrypt("AES-256-GCM", key, message);
  const plaintext = await decrypt("AES-256-GCM", key, packet);
  return { digest, plaintext };
}

const prepare = key => prepareAesGcmKey("AES-256-GCM", key);
```

Pass a 32-byte key to this example. Close the handle returned by `await prepare(key)` when finished.
