# Contributing details

The specialised parts of [CONTRIBUTING.md](../../CONTRIBUTING.md). The rules that apply to every change are there.

## Selection props

The rule is under [Selection props](../../CONTRIBUTING.md#selection-props) in CONTRIBUTING.

`SystemPage` (`selectedTab`, `onSelectTab`) already follows it. Four components keep the old names until the next
breaking batch renames them:

| Component | Today | Target |
| --- | --- | --- |
| `Tabs` | `selectedIndex`, `onChange` | `selectedTab`, `onSelectTab` |
| `DataTable` | `selected`, `onRowClick` | renamed to the rule |
| `TransactionsList` (and `TransactionsListPage`, which inherits it) | `selectedId`, `onTransactionSelect` | `selectedTransactionId`, `onSelectTransaction` |
| `TransactionsExplorerSidebar` | `selected`, `onSelect` | renamed to the rule |

## Tests and stories

### Snapshot ids

When a snapshot value is a DOM element or fragment (`asFragment()`), the serializer `vitest.snapshot-ids.ts` replaces
its generated ids (`_r_…_`, `_R_…_`, `«r…»`, the counter of a `headlessui-…` id) with `[id-N]`, numbered once for the
whole tree in print order, so the `for` / `aria-controls` relations stay readable and adding a test does not rewrite the
file. Only the values of the `id`, `for`, `name`, `form`, `list`, `popovertarget` and `aria-controls` / `-labelledby` /
`-describedby` / `-owns` / `-activedescendant` / `-errormessage` / `-details` attributes change; every other value (a
string, an array, an object, a tree inside one of them) prints as without the serializer. A tree holding a shadow root
or a defined custom element, and a `ShadowRoot` itself, also print as without it, ids included. A change in these
placeholders is a real change (a relation now points elsewhere): read it, do not just update. Only string values and
`toThrowErrorMatchingInlineSnapshot` are not stabilised; a DOM tree passed to `toMatchFileSnapshot` is.

### Spies and stubs

Vitest restores spies and stubbed globals before each test (`restoreMocks`, `unstubGlobals`), so a spy or a stub set at
module scope or in `beforeAll` is undone before the first test: set it in the test or in `beforeEach`.
One restore stays by hand: that of a silenced `console.error` where a component renders, at the end of the test or in
`afterEach`, because the act guard and the unmount run before Vitest restores and the spy would hide what they report.

### Narrow-width story plays

A story's `play` function acts only on what shows at every width: a part hidden below a breakpoint (`hidden sm:block`)
cannot be reached on a narrow screen. The story tests run at the test browser's default width only (1200 px, the default
of the Storybook test addon), so such a test passes there and fails in a narrow viewport. Guard the steps that need the
tab list with `isTabListShown()` from `Components/Tabs/Tabs.play.samples` and drive the select below it. A story pins a
narrow width with `globals: { viewport: { value: "mobile1" } }` (320 px); add such a variant so the narrow branch runs
in `pnpm test:storybook`, and query the select by role so a hidden one fails.

## Dependencies

`minimumReleaseAge` in `pnpm-workspace.yaml` and `test/consumer/pnpm-workspace.yaml` makes pnpm refuse to resolve any
version published less than 7 days ago. With the pinned pnpm 10.34.6 it acts only when pnpm resolves a version
(`pnpm add`, `pnpm update`, an install without a lockfile), never on an install from an up-to-date lockfile, frozen or
not: a frozen install accepts a younger version already in the lockfile.

A Dependabot security pull request ignores both `minimumReleaseAge` and Dependabot's cooldown (also 7 days): Dependabot
runs pnpm with `--config.minimum-release-age=0`, and applies the cooldown to version updates only. Such a pull request
can bring a version younger than 7 days, which the frozen install accepts without an exclusion.

For an urgent security fix that you resolve yourself, add the exact version to `minimumReleaseAgeExclude` in both files
that resolve it (for example `"pkg@1.2.3"`), and say why in the pull request. Each younger dependency the fix pulls in
needs its own exact entry. Apart from the standing exception below, an exclusion is always an exact `name@version`,
never a bare name or a pattern. Remove the entry once the version is older than 7 days.

The one standing exception is `@msqd/lydia` in `test/consumer/pnpm-workspace.yaml`: it is our own package, and the
post-publish registry check installs it right after release.

The Security workflow also audits the consumer fixture's lockfile (`pnpm audit --dir test/consumer --audit-level high`,
full tree), the one the release gates install; Dependabot cannot update it. A failure in the "Audit the consumer fixture
dependencies" step is fixed by running `pnpm build` (the script packs the repository, which needs a built `dist/`), then
regenerating the lockfile with `LYDIA_CONSUMER_UPDATE_LOCK=1 node test/consumer/check.mjs` (or passing it the path of a
tarball packed from the current tree, which needs no `dist/`). When no fixed version resolves, add an override in
`test/consumer/pnpm-workspace.yaml` first, then regenerate the same way: `pnpm audit` reads only `pnpm-lock.yaml`. A
fixture override follows the root `overrides` convention: a comment gives the advisory and the parent, and the override
is dropped once the parent's own range allows the fix. A fixed version younger than 7 days resolves neither way, because
the regeneration copies the fixture's `minimumReleaseAge`: add its exact-version entry to `minimumReleaseAgeExclude` in
`test/consumer/pnpm-workspace.yaml`, as above.

`packageManager` in `test/consumer/package.json` copies the root's and moves with it.

## Features from other projects

A feature pull request that arrives without a Ready issue gets one before acceptance. When its behavior has more than
one state, the issue carries a state table and the maintainers validate a Storybook mockup before implementation goes
further. Acceptance testing verifies a decided behavior; it does not design one.
