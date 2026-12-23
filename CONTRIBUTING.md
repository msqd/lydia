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

`minimumReleaseAge` in `pnpm-workspace.yaml` and `test/consumer/pnpm-workspace.yaml` makes pnpm refuse any version published less than 7 days ago. Dependabot's cooldown is also 7 days, but it does not hold back security updates and this rule does: a security fix younger than 7 days needs an exclusion, as below. With the pinned pnpm 10.34.6 it acts only when pnpm resolves a version (`pnpm add`, `pnpm update`, an install without a lockfile), never on an install from an up-to-date lockfile, frozen or not: a younger version already in a lockfile is not caught. For an urgent security fix only, add the exact version to `minimumReleaseAgeExclude` in both files that resolve it (for example `"pkg@1.2.3"`), and say why in the pull request. Each younger dependency the fix pulls in needs its own exact entry. Apart from the standing exception below, an exclusion is always an exact `name@version`, never a bare name or a pattern. Remove the entry once the version is older than 7 days.

The one standing exception is `@msqd/lydia` in `test/consumer/pnpm-workspace.yaml`: it is our own package, and the post-publish registry check installs it right after release.

The Security workflow also audits the consumer fixture's lockfile (`pnpm audit --dir test/consumer --audit-level high`, full tree), the one the release gates install; Dependabot cannot update it. A failure in the "Audit the consumer fixture dependencies" step is fixed by running `pnpm build` (the script packs the repository, which needs a built `dist/`), then regenerating the lockfile with `LYDIA_CONSUMER_UPDATE_LOCK=1 node test/consumer/check.mjs` (or passing it a tarball path, which needs no `dist/`). When no fixed version resolves, add an override in `test/consumer/pnpm-workspace.yaml` first, then regenerate the same way: `pnpm audit` reads only `pnpm-lock.yaml`. A fixed version younger than 7 days resolves neither way, because the regeneration copies the fixture's `minimumReleaseAge`: add its exact-version entry to `minimumReleaseAgeExclude` in `test/consumer/pnpm-workspace.yaml`, as above.

`packageManager` in `test/consumer/package.json` copies the root's and moves with it.

## Language

Everything is in English: code, comments, documentation, commits, issues and pull requests.

## Code

- Write clear code in strict TypeScript, without implicit types. Comment only what is complex or non-obvious, never what the code already says.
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

`SystemPage` (`selectedTab`, `onSelectTab`) already follows it. Four components keep the old names until the next breaking batch renames them:

| Component | Today | Target |
| --- | --- | --- |
| `Tabs` | `selectedIndex`, `onChange` | `selectedTab`, `onSelectTab` |
| `DataTable` | `selected`, `onRowClick` | renamed to the rule |
| `TransactionsList` (and `TransactionsListPage`, which inherits it) | `selectedId`, `onTransactionSelect` | `selectedTransactionId`, `onSelectTransaction` |
| `TransactionsExplorerSidebar` | `selected`, `onSelect` | renamed to the rule |

## Tests and stories

Every added or changed component updates its tests and its stories. Each component has its own story file with examples. Write unit tests with Vitest and React Testing Library, and snapshot tests when testing rendering (update them with `pnpm test:update`).

When a snapshot value is a DOM element or fragment (`asFragment()`), the serializer `vitest.snapshot-ids.ts` replaces its generated ids (`_r_…_`, `_R_…_`, `«r…»`, the counter of a `headlessui-…` id) with `[id-N]`, numbered once for the whole tree in print order, so the `for` / `aria-controls` relations stay readable and adding a test does not rewrite the file. Only the values of the `id`, `for`, `name`, `form`, `list`, `popovertarget` and `aria-controls` / `-labelledby` / `-describedby` / `-owns` / `-activedescendant` / `-errormessage` / `-details` attributes change; every other value (a string, an array, an object, a tree inside one of them) prints as without the serializer. A tree holding a shadow root or a defined custom element, and a `ShadowRoot` itself, also print as without it, ids included. A change in these placeholders is a real change (a relation now points elsewhere): read it, do not just update. Only string values and `toThrowErrorMatchingInlineSnapshot` are not stabilised; a DOM tree passed to `toMatchFileSnapshot` is.

Vitest restores spies and stubbed globals before each test (`restoreMocks`, `unstubGlobals`), so a spy or a stub set at module scope or in `beforeAll` is undone before the first test: set it in the test or in `beforeEach`.

A story's `play` function acts only on what shows at every width: a part hidden below a breakpoint (`hidden sm:block`) cannot be reached on a narrow screen. The story tests run at the test browser's default width only (1200 px, the default of the Storybook test addon), so such a test passes there and fails in a narrow viewport. Guard the steps that need the tab list with `isTabListShown()` from `Components/Tabs/Tabs.play.samples` and drive the select below it. A story pins a narrow width with `globals: { viewport: { value: "mobile1" } }` (320 px); add such a variant so the narrow branch runs in `pnpm test:storybook`, and query the select by role so a hidden one fails.

## Commits and pull requests

- Commits are atomic and follow [Conventional Commits](https://www.conventionalcommits.org).
- A pull request that changes `src/` adds one changelog fragment, `changelog.d/<issue>.<type>.md`, instead of editing `CHANGELOG.md`; see [RELEASING.md](RELEASING.md). A pull request that needs none carries the `no-changelog` label.
- Open the pull request against `main`, and fill in its template.

### Features from other projects

A feature pull request that arrives without a Ready issue gets one before acceptance. When its behavior has more than one state, the issue carries a state table and the maintainers validate a Storybook mockup before implementation goes further. Acceptance testing verifies a decided behavior; it does not design one.

An ADR merges with the code that implements it, in the same pull request or after it, never ahead of a feature that has not passed acceptance testing.

## Licensing

Lydia is licensed under the [Mozilla Public License 2.0](LICENSE). Your contribution is licensed under the same terms (inbound = outbound).

Lydia takes no code or design from Tailwind UI / Tailwind Plus. Components are written here; do not contribute anything derived from them.
