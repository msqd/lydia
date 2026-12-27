# 5. A command remakes the screenshots of a consumer's documentation

Date: 2026-12-27. Status: proposed.

Four decisions, one per question of [#388](https://github.com/msqd/lydia/issues/388):

1. **Same data, same bytes.** With fixed fixtures and the capture steps below, two runs give identical files, so a file
   that changes means that the interface changed.
2. **Declaration.** The consumer lists its screens as plain data. Sign-in stays out of the list.
3. **Where it runs.** A command, in the consumer's CI at release, inside Playwright's container image.
4. **Where it ships.** A package of its own in this repository, with Playwright as a peer dependency.

## Context

The screenshots of a consumer's documentation age at every release. Lydia will ship the tooling that remakes them, on a
system filled with fixtures. A throwaway script tested the approach on three of Lydia's pages: the transactions list, a
transaction, and the overview with its 24 charts. It ran on the code of
[#650](https://github.com/msqd/lydia/pull/650), where history charts mount when shown.

## Decision

### 1. Same data, same bytes

The three files were identical, byte for byte, in one process, in several processes, with six busy loops beside (the
overview, 10 runs), in Chromium 159 and 161, and in Playwright's container image.

The steps, in this order:

1. Start the page's clock at the date of the fixtures, seed `Math.random`, and set the time zone, the locale and the
   width.
2. Wait for the `ready` element of the screen, then for the fonts.
3. Give the window the height of the page, until that height stops changing.
4. Capture until two captures in a row are equal, CSS animations and caret off.
5. Pause the clock at a fixed time, 30 s after the start, and capture again the same way. This is the file kept.

What moves without them, in pixels that differ between two captures:

| Cause | Pixels | What freezes it |
| --- | --- | --- |
| Relative dates of the list, 65 s apart | 1,108 | The clock |
| Fixtures dated from the day they are loaded, 65 s apart | 88,904 (list), 166,454 (overview) | Fixed dates in the fixtures. Nothing in the browser does |
| `Math.random` in the page's data | 180,991 | A seeded `Math.random` |
| Time zone, UTC or New York | 5,360 (list), 133,160 (overview) | A set time zone |
| Loading rows that pulse | 52,240 | Playwright's `animations: "disabled"` |
| A chart that animates (control page: Lydia's do not) | 34,528 | Two equal captures, or the paused clock |
| A counter of seconds (control page) | 100 | The paused clock |
| Caret of a focused field (control page) | 19 | Playwright's `caret: "hide"`, its default |
| Lato arriving 1.5 s late | 0; 395,823 if the wait is off | Playwright waits for the fonts by itself |
| Scrollbars | 0; 24 on the overview | Hidden, Playwright's default |
| System fonts: Liberation missing | 82,572 (list), 254,388 (overview) | The container image |

The last line is why the image matters: paths, code and the text of the charts use the fonts of the machine.

**All the charts: the window takes the height of the page** (step 3). Every chart then mounts, and the file is the same
with and without `eagerCharts`.

Beaten:

- **Playwright's `fullPage`.** The window measures 1 x 1 for a moment, so the summary charts are drawn again. With
  `eagerCharts` and two equal captures, 4 runs in 8 were still wrong, without an error.
- **`eagerCharts` alone.** Each consumer would have to wire it to its address, and it does not cover the other content
  that mounts when shown. It stays the answer for a page that scrolls inside a container, which step 3 does not reach.
- **Scrolling through the page.** Slower, and the capture still needs step 3 or `fullPage`.
- **A constant date** (`setFixedTime`). A chart that animates stays on its first frame.

### 2. Declaration: a list of plain data

```js
export default {
  clock: "2026-03-10T14:00:00Z", // the date of the fixtures
  timeZone: "UTC",
  screens: [
    { name: "transactions", path: "/transactions", width: 1280, ready: "tbody tr:has-text('/api/orders')" },
    { name: "transaction", path: "/transactions/tx1", width: 1280, ready: "main :text('201 Created')", element: "main" },
  ],
};
```

- `ready` is required. It names something that only the loaded data draws. `element` crops; without it, the whole page.
- The base address is an argument of the command: the same list serves a laptop and the CI.
- **Sign-in**: the command takes the path of a Playwright storage state (cookies and local storage). A step of the
  consumer's own signs in to the fixture system, with an account from the CI's secrets, and writes that file,
  git-ignored. The list holds neither a credential nor that path.

A screen that is not right fails the command, and the message names it. Each of these was run:

| Case | Message, after the name of the screen |
| --- | --- |
| HTTP 500 | `the page answered HTTP 500 at /broken` |
| Answers 200, shows Lydia's `ErrorFallback` | `the page shows an error: "Something went wrong / ..."` |
| Not signed in | `sent to /login instead of /transactions (signed in?)` |
| API in error | `"tbody tr..." is missing after 2500 ms; failed requests: 500 /api/transactions` |
| API that never answers, or no rows | `"tbody tr..." is missing after 2500 ms` |
| Element missing | `element "..." is missing` |
| Element there but empty | `element "..." is empty (1216x0)` |

Beaten:

- **One script per screen.** Each would repeat the steps of decision 1, and forget some.
- **Sign-in fields in the list.** They call for credentials in the repository, and every login page differs.
- **Waiting for the network to be idle** instead of `ready`. An empty list and an error page are idle too.

### 3. Where it runs: a command, in the consumer's CI

The consumer's release starts its system with its fixtures, signs in, and runs the command in
`mcr.microsoft.com/playwright`, at the tag of its own Playwright version. The files go to a folder of its documentation.
The same command, in the same image, serves locally.

Beaten:

- **A Playwright preset.** Its test runner compares captures with references. Here the capture is the product, and a
  consumer without Playwright tests would have to set up a test suite for a list.
- **Lydia's CI.** It has neither the consumer's system nor its fixtures.
- **The CI runner without the image.** The consumer does not choose its fonts (not run).

### 4. Where it ships: its own package

`@msqd/lydia-screenshots` (name to confirm), in this repository, published by the same `v*` tag and at the same version
as `@msqd/lydia`. `playwright` is a peer dependency: the consumer's version decides the browser and the image's tag.

The cost is in [ADR 3](0003-npm-distribution.md)'s workflow, which publishes one package: `publish.yml` names
`@msqd/lydia` in its lookup, its tarball check and its registry check, and `pnpm-workspace.yaml` lists no package. The
first version is published by hand, then npm's trusted publisher is set, as for 0.6.0.

Beaten:

- **Inside `@msqd/lydia`, Playwright as an optional peer.** The closest: nothing more to install, and nothing to change
  in the publishing. But it puts Node code and a Playwright range in a browser library, for the few who take captures.
- **Inside `@msqd/lydia`, Playwright as a plain peer.** pnpm installs a missing peer by itself: 19 MB for every
  consumer, when Lydia is 1.8 MB.
- **Playwright as a plain dependency of the new package.** A consumer that already has Playwright could get a second
  version, with a second browser.
- **Its own version and tag.** A second tag scheme, changelog and set of release checks for a small package.

`minimumReleaseAge` blocks nothing: Playwright 1.66.1 was over 7 days old on the day of this record. A consumer with the
same rule takes a new Playwright, and its image, a week late.

## Consequences

- The consumer's fixtures have fixed dates. Without that, every file that shows a date changes at every release.
- A new version of Playwright can change every file at once. Between Chromium 159 and 161, none did.
- A page whose height follows the window (`110vh`) fails: `its height grows with the window`.
- `ErrorFallback` is recognised by its text today. It needs a stable mark.

Not tested: GitHub's runner, another processor (ARM), Firefox and WebKit, a page that scrolls inside a container, a
sign-in through an external provider (the one tested is a form and a cookie), a scale other than 1.
