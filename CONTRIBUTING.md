# Contributing

Contributions are welcome. By taking part you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md). Report security vulnerabilities as described in [SECURITY.md](SECURITY.md), never in a public issue.

Lydia is a React, TypeScript and Vite component library, shared as the frontend base of several API observability projects. Open an issue before a large change.

## Prerequisites

- Node.js 24.15 or later: within Node 24, `jsdom` (the unit tests' DOM) supports nothing older. CI runs the version in [`.nvmrc`](.nvmrc).
- [pnpm](https://pnpm.io). Use it for dependencies and scripts; do not use `npm`, `npx` or `yarn`.
- Playwright's Chromium, for the story tests, once per machine: `pnpm exec playwright install chromium`, then `pnpm exec playwright install-deps chromium` (system libraries, needs root).
- [`uv`](https://docs.astral.sh/uv/), only to build the changelog with `pnpm changelog` (see [RELEASING.md](RELEASING.md)).

Install with `pnpm install --frozen-lockfile`.

## Commands

| Command | What it does |
| --- | --- |
| `pnpm test <name>` | Unit tests; omit the name to run them all. It does not build: the suites that read `dist/` skip, titled `needs pnpm build`; they read whatever `dist/` is on disk, so run `pnpm build` first after a change, alone (it empties `dist/`). |
| `pnpm test:storybook <name>` | Story tests in a browser; omit the name to run them all. |
| `pnpm test:all` | Unit and story tests. |
| `pnpm test:coverage` | Unit tests with coverage, report in `coverage/`. The thresholds hold for the full run only: with a name, the report still counts every shipped file, so they fail. |
| `pnpm test:update` | Update the unit snapshots. |
| `pnpm bench` | Run the benches. CPU-heavy: it runs on one worker. |
| `pnpm storybook` | Build Storybook. Check that it builds; the development server is `pnpm dev`. |
| `pnpm build` | Build the library. |
| `pnpm check` | Lint and format the JS, TS and JSON files in the scope of `files.includes` in `biome.jsonc`, minus what `.gitignore` files and `.git/info/exclude` ignore, **rewriting files** (`biome check --write`), then type-check. |
| `pnpm check-ci` | The same lint and format check without rewriting; a warning fails it. Fix it, or ignore it in place with `biome-ignore` and its reason. |
| `pnpm types` | Type-check; writes nothing to `dist/`. |
| `make qa` | Types, lint, all tests, and both builds. |

Prefer scoped runs (`pnpm test Button`) so that you do not touch unrelated work. Do not ignore `act(...)` warnings.

## Dependencies

`minimumReleaseAge` in `pnpm-workspace.yaml` and `test/consumer/pnpm-workspace.yaml` makes pnpm refuse to resolve any version published less than 7 days ago. For an urgent security fix only, add the exact version to `minimumReleaseAgeExclude` in both files that resolve it (for example `"pkg@1.2.3"`), and say why in the pull request. Each younger dependency the fix pulls in needs its own exact entry. Apart from the standing exception below, an exclusion is always an exact `name@version`, never a bare name or a pattern. Remove the entry once the version is older than 7 days.

The one standing exception is `@msqd/lydia` in `test/consumer/pnpm-workspace.yaml`: it is our own package, and the post-publish registry check installs it right after release.

Adding an exclusion, changing `packageManager`, or a failed consumer audit? Read [dependencies](docs/development/contributing.md#dependencies).

## Language

Everything is in English: code, comments, documentation, commits, issues and pull requests.

## Code

- Write clear code in strict TypeScript, without implicit types. Comment only what is complex or non-obvious, never what the code already says.
- Shipped code and styles run on the [browser floor](README.md#-browser-support). The type check refuses newer ECMAScript APIs only: check browser (DOM) APIs and CSS features in review, against [MDN's compatibility data](https://github.com/mdn/browser-compat-data).
- Do not copy code to modify it: factor it.
- Keep each change focused on one concern. Suggest next steps instead of folding them in.
- Components are simple, isolated, functional, with hooks and no class components, and have one responsibility. Split a component that does too much.
- `Components` holds user interface elements: pure and stateless, no data fetching or updating. They receive props and render.
- Follow HTML and DOM standards and accessibility: semantic elements, ARIA attributes where needed. Extend the matching `ComponentProps` type so that users can override the underlying element's props.
- Styling uses Tailwind CSS 4 with CSS variables for colors. The theme is configured with CSS directives in `src/main.css`, not in a `tailwind.config` file. To use `@apply` in a CSS file, `@import "@/main.css";`.

### Selection props

Every new or changed public selection prop, from 0.10 on, follows this rule; review checks it.

- An input is controlled with `value` and `onChange`.
- A pick in a page or a list uses `selected<Thing>` and `onSelect<Thing>`, for example `selectedTransactionId` and `onSelectTransaction`.

Changing an existing component's selection prop? Read [the old names](docs/development/contributing.md#selection-props).

## Tests and stories

Every added or changed component updates its tests and its stories. Each component has its own story file with examples. Write unit tests with Vitest and React Testing Library, and snapshot tests when testing rendering (update them with `pnpm test:update`).

Read [the test details](docs/development/contributing.md#tests-and-stories) before updating changed `[id-N]` snapshots (a real change), or writing a spy, a stub or a story `play`.

## Commits and pull requests

- Commits are atomic and follow [Conventional Commits](https://www.conventionalcommits.org).
- A pull request that changes `src/` adds one changelog fragment, `changelog.d/<issue>.<type>.md`, instead of editing `CHANGELOG.md`; see [RELEASING.md](RELEASING.md). A pull request that needs none carries the `no-changelog` label.
- Open the pull request against `main`, and fill in its template.

Feature from another project? Read [what it needs](docs/development/contributing.md#features-from-other-projects).

An ADR merges with the code that implements it, in the same pull request or after it, never ahead of a feature that has not passed acceptance testing. One exception: an ADR that ends a spike and sets the shape of later issues merges alone, once the maintainer has accepted it.

## Licensing

Lydia is licensed under the [Mozilla Public License 2.0](LICENSE). Your contribution is licensed under the same terms (inbound = outbound).

Lydia takes no code or design from Tailwind UI / Tailwind Plus. Components are written here; do not contribute anything derived from them.
