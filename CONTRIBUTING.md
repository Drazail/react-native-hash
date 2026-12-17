# Contributing to React Native Hash

Thank you for your interest in contributing to React Native Hash! From commenting on and triaging issues, to reviewing and sending Pull Requests, all contributions are welcome.

The [Open Source Guides](https://opensource.guide/) website has a collection of resources for individuals, communities, and companies who want to learn how to run and contribute to an open source project. Contributors and people new to open source alike will find the following guides especially useful:

* [How to Contribute to Open Source](https://opensource.guide/how-to-contribute/)
* [Building Welcoming Communities](https://opensource.guide/building-community/)


### [Code of Conduct](https://github.com/Drazail/react-native-hash/blob/master/CODE_OF_CONDUCT.md)

As a reminder, all contributors are expected to adhere to the [Code of Conduct](https://github.com/Drazail/react-native-hash/blob/master/CODE_OF_CONDUCT.md).

## Ways to Contribute

If you are eager to start contributing code right away, we have a list of [good first issues](https://github.com/drazail/react-native-hash/labels/good%20first%20issue) that contain bugs which have a relatively limited scope. As you gain more experience and demonstrate a commitment to evolving React Native Hash, you may be granted issue management permissions in the repository.

There are other ways you can contribute without writing a single line of code. Here are a few things you can do to help out:

1. **Replying and handling open issues.** Some issues may lack necessary information. You can help out by guiding people through the process of filling out the issue template, asking for clarifying information, or pointing them to existing issues that match their description of the problem.
2. **Reviewing pull requests for the docs.** Reviewing documentation updates can be as simple as checking for spelling and grammar. If you encounter situations that can be explained better in the docs, click **Edit** at the top of most docs pages to get started with your own contribution.
3. **Help people write test plans.** Some pull requests sent to the main repository may lack a proper test plan. These help reviewers understand how the change was tested, and can speed up the time it takes for a contribution to be accepted.

Each of these tasks is highly impactful, and maintainers will greatly appreciate your help.

## Preview the documentation site

Run `npx @upstash/docs7 dev docs` from the repository root. Open the local URL printed by the CLI. Navigation lives in `docs/docs.json`. Keep the shared guides in Markdown with a single `title` line in the frontmatter. The introduction, quickstart and agent setup pages use MDX for the site. Check the sidebar, code samples and `/llms.txt` in the preview.

## Documentation for coding agents

Edit the guides in `docs/` and the library description in `context7.json`. Run `npm run docs:agents` and commit the updated `llms.txt` and `llms-full.txt`. Run `node scripts/agent-docs.cjs --check` to verify them.

Keep the skill and its references in `.agents/skills/react-native-hash/`. The prepare script copies them to `dist/skills/react-native-hash/` for npm consumers. To test discovery, install the packed tarball in a clean app and run `npx skills sync --dry-run`.

After [registering the repository with Context7](https://context7.com/add-library), maintainers can set the `CONTEXT7_API_KEY` GitHub Actions secret to enable refreshes when the guides or index settings change.
