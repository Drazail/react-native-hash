# react-native-hash

Hash text, bytes, files, and folders in React Native. Use the same crypto functions and hooks on Android, iOS, and Expo Go.

## Installation

```sh
npm install react-native-hash
```

**4.1.x is the long-term support (LTS) line.** If you use 3.x or 4.0.0, review the [feature comparison](docs/3.x-vs-4.x.md) before upgrading.

## Compatibility and migration

The published 4.1.0 package declares React Native 0.88.2 through 0.88.x and 0.89.x with React 19.3. See [setup](docs/setup.md) for Expo SDK 58 and native builds.

For older apps, we checked React Native 0.79.0 with React 19.0.0 and the default Metro configuration, and 0.72.17 with React 18.2.0 and a [Metro configuration for 4.1](docs/compatibility.md#metro-on-react-native-072). These pairs are outside the published peer ranges.

The [migration guide](docs/compatibility.md#migrate-from-3x-or-400) covers installation, hook setters, native builds, and file batches. Version 3.0.3 is end-of-life. Earlier releases and 4.0.0 are deprecated.

## Quick start

```js
import { JSHash } from "react-native-hash";

JSHash("abc", "SHA-256").then(console.log);
// ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad
```

### Hash text as you type

```jsx
import { Text, TextInput, View } from "react-native";
import { useHash } from "react-native-hash";

function HashText() {
  const [digest, , setMessage] = useHash("SHA-256", "");
  return (
    <View>
      <TextInput placeholder="Message" onChangeText={setMessage} />
      <Text selectable>{digest}</Text>
    </View>
  );
}
```

## Documentation

Version 4.1.0 adds file, crypto, and Expo imports alongside the existing 4.x API.

- [Setup](docs/setup.md) — React Native, Expo Go, development builds, and the example app.
- [Strings and hooks](docs/api.md) — `JSHash`, `JSHmac`, `useHash`, `useHmac`, and `CONSTANTS`.
- [Files and folders](docs/files.md) — file digests, HMAC verification, filters, batches, and cancellation.
- [Cryptography](docs/crypto.md) — algorithm imports, hooks, secure randomness, and native providers.
- [Native 4.x API](docs/api.md#native-methods) — `RNHash` methods and batch events.

## Contributing

See the [contributing guide](https://github.com/Drazail/react-native-hash/blob/master/CONTRIBUTING.md) and [code of conduct](https://github.com/Drazail/react-native-hash/blob/master/CODE_OF_CONDUCT.md).

## License

[Apache-2.0](LICENSE)
