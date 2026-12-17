# react-native-hash

[![Install react-native-hash on skills.sh](https://skills.sh/b/drazail/react-native-hash)](https://skills.sh/drazail/react-native-hash/react-native-hash)

Hash large files on Android and iOS with native workers that keep file contents off the JavaScript thread and out of the JavaScript heap. [Scan folders recursively](docs/files.md#filter-a-folder), filter by suffix and size, and process digests in batches. Use the same file API in [Expo Go](docs/setup.md#expo-go) through the Expo adapter.

[Documentation](https://react-native-hash.docs7.io/) · [Quickstart](https://react-native-hash.docs7.io/quickstart) · [Coding agents](https://react-native-hash.docs7.io/agents) · [Context7](https://context7.com/drazail/react-native-hash)

## Installation

```sh
npm install react-native-hash
```

**4.1.x is the long-term support (LTS) line.** The wider peer ranges below start in **4.1.1**. To follow the LTS line, run `npm install react-native-hash@lts`.

### Migration cheat sheet

Keep the React version required by your React Native app. For exact version pairs and copyable settings, see [Compatibility and migration](docs/compatibility.md).

| Your app | What to do for 4.1.2 |
| --- | --- |
| React Native 0.72.17 or later in 0.72.x | [Enable Metro package exports](docs/compatibility.md#metro-on-react-native-072). Also disable inline requires for byte and file imports. |
| React Native 0.73–0.78 | [Enable Metro package exports](docs/compatibility.md#metro-on-react-native-073-to-078) and restart Metro. |
| React Native 0.79–0.87, 0.88.2+ in 0.88.x, or 0.89.x | Use the default React Native Metro configuration. |
| React Native 0.88.0 or 0.88.1 | Upgrade to 0.88.2 or later in 0.88.x first. |
| Upgrading from 3.x or 4.0.0 | Keep root imports. [Check hook setters](docs/compatibility.md#migrate-from-3x-or-400), set iOS to 15.1 or later, reinstall pods and rebuild both apps. |
| Upgrading from 4.1.0 | Keep existing API calls. Apply the Metro settings above for your React Native version. |

See the [3.x and 4.x comparison](docs/3.x-vs-4.x.md) for API changes and [setup](docs/setup.md) for native builds and Expo SDK 58.

## Coding agents

Install the [react-native-hash skill](.agents/skills/react-native-hash/SKILL.md) in your project with the [skills CLI](https://skills.sh/docs).

```sh
npx skills add Drazail/react-native-hash --skill react-native-hash
```

To discover skills from installed npm packages, run `npx skills sync --dry-run` in your project. Run `npx skills sync` to install your selection.

See [common tasks](docs/recipes.md), the [documentation index](llms.txt) or the [full text for agents](llms-full.txt).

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
