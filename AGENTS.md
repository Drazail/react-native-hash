# Repository guidance

Read the root [`.AGENT`](.AGENT) for the package skill. Open the local planning and skill files below when present. In a fresh checkout, use the README, package metadata, source, and test configuration for project context.

Read [Plans/architecture.md](Plans/architecture.md) before changing the library. It defines the stateless main module, function-oriented API, and ownership of per-call state. Read [Plans/PLANNING.md](Plans/PLANNING.md) for implementation planning, the project roadmap, public contracts, and verification. For scoped audits and substantial phase reviews, use [Plans/audits.md](Plans/audits.md) with the project-specific checks in the plan.

Use the relevant React Native skill when working in its area.

- [Upgrading React Native](Plans/skills/upgrading-react-native/SKILL.md) for the example app, React Native versions, and native build changes.
- [Create React Native Library](Plans/skills/create-react-native-library/SKILL.md) for package structure, autolinking, and native module scaffolding references in this existing library.
- [React Native Best Practices](Plans/skills/react-native-best-practices/SKILL.md) for Hermes benchmarks, memory, native threading, and TurboModules.
- [GitHub Actions Build Artifacts](Plans/skills/github-actions/SKILL.md) for Android emulator and hosted iOS simulator builds and artifacts.

Use the project plan and actual package versions when adapting upstream examples. The local skill copies are from [Callstack Agent Skills](https://github.com/callstackincubator/agent-skills/tree/59e9d17446a248b21d86f078fcd0bd2d36db1ca4), with [the MIT license](Plans/skills/LICENSE.callstack).
