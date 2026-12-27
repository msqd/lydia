# 5. A command remakes the screenshots of a consumer's documentation

Date: 2026-12-27. Status: accepted.

Four decisions, one per question of [#388](https://github.com/msqd/lydia/issues/388):

1. **Same data, same bytes.** With fixed fixtures and the capture steps below, two runs in the same image, on the same
   kind of machine, give identical files. There, a file that changes means that the interface changed.
2. **Declaration.** The consumer lists its screens as plain data. Sign-in stays out of the list.
3. **Where it runs.** A command, in the consumer's CI at release, inside Playwright's container image.
4. **Where it ships.** Inside `@msqd/lydia`, with Playwright as an optional peer dependency.

## Context

The screenshots of a consumer's documentation age at every release. Lydia will ship the tooling that remakes them, on a
system filled with fixtures. A throwaway script tested the approach on three of Lydia's pages: the transactions list, a
transaction, and the overview with its 24 charts. It ran on the code of
[#650](https://github.com/msqd/lydia/pull/650), where history charts mount when shown. A second script, on the stories
of the same pages, gave the figures on window heights, slow screens, sessions, fonts and scrollbars.

## Decision

### 1. Same data, same bytes

The three files were identical, byte for byte, in one process, in several processes, with six busy loops beside (the
overview, 10 runs), in Chromium 159 and 161, and in Playwright's container image.

The steps, in this order:

1. Start the page's clock at the date of the fixtures, seed `Math.random`, and set the time zone, the locale and the
   width.
2. Wait for the `ready` element of the screen, then for the fonts.
3. Give the window the height of the page, until that height stops changing. Then put the first height back for a
   moment: an element whose own height differs follows the window, and the screen fails.
4. Capture until two captures in a row are equal, CSS animations and caret off.
5. Pause the clock at a fixed time, 30 s after the start, and capture again the same way. This is the file kept.

The clock cannot be paused at a time already passed: loading the page and steps 2 to 4 have those 30 s. A slower screen
fails by name; its `pauseAfter`, in seconds, gives it more (ready after 32 s, a page fails at 30 and gives two equal
files at 60). A height that never settles (`110vh`) needs `height`.

What moves without them:

| Cause | Pixels that differ without the freeze | What freezes it |
| --- | --- | --- |
| Relative dates of the list, 65 s apart | 1,108 | The clock |
| Fixtures dated from the day they are loaded, 65 s apart | 88,904 (list), 166,454 (overview) | Fixed dates in the fixtures, and a fixed clock on their server. Nothing in the browser does |
| `Math.random` in the page's data | 180,991 | A seeded `Math.random` |
| Time zone, UTC or New York | 5,360 (list), 133,160 (overview) | A set time zone |
| Loading rows that pulse | 52,240 | Playwright's `animations: "disabled"` |
| A chart that animates (control page: Lydia's do not) | 34,528 | Two equal captures, or the paused clock |
| A counter of seconds (control page) | 100 | The paused clock |
| Lato arriving 1.5 s late | 178,681 (list), 1,021,911 (overview) | Playwright's own wait for the fonts |
| Scrollbars | 0 (list), 4 (overview) | Hidden, Playwright's default |
| System fonts: Liberation missing | 82,572 (list), 254,388 (overview) | The container image: paths, code and the text of the charts use the fonts of the machine |

**All the charts: the window takes the height of the page** (step 3). Every chart then mounts, and the file is the same
with and without `eagerCharts`: the overview's 24 charts, 10 runs, six of them at once.

**Its limit: a height that follows the window** (`50vh`, a drawer). Without the look back, a `50vh` block goes from 360
to 2,000 px and nothing fails. Of Lydia's pages, the alerts with their drawer open are concerned (720 to 877 px), not
the layout's `min-h-screen`. The way out is the screen's `height`: the window keeps it, step 3 is skipped, and what is
below is not in the file. `element` alone crops a block already stretched.

Beaten:

- **Playwright's `fullPage`.** The window measures 1 x 1 for a moment, so the summary charts are drawn again. With
  `eagerCharts` and two equal captures, 4 runs in 8 were still wrong, without an error.
- **`eagerCharts` alone.** Each consumer would have to wire it to its address, and it does not cover the other content
  that mounts when shown. It stays the answer for a page that scrolls inside a container, which step 3 does not reach.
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
  `height` and `pauseAfter` are optional, for the two limits of decision 1.
- The base address is an argument of the command: the same list and image serve a laptop and the CI.
- **Sign-in**: the command takes the path of a Playwright storage state (cookies and local storage). A step of the
  consumer's own signs in to the fixture system, with an account from the CI's secrets, and writes that file,
  git-ignored. The list holds neither a credential nor that path. The file has IndexedDB only if saved with
  `indexedDB: true`, and never `sessionStorage`: a consumer whose session lives there needs another sign-in.

A screen that is not right fails the command, and the message names it. Each of these was run, with a wait of 2,500 ms
for `ready` in the first script; the command waits until the pause:

| Case | Message, after the name of the screen |
| --- | --- |
| HTTP 500 | `the page answered HTTP 500 at /broken` |
| Answers 200, shows Lydia's `ErrorFallback` | `the page shows an error: "Something went wrong / ..."` |
| Not signed in | `sent to /login instead of /transactions (signed in?)` |
| API in error | `"tbody tr..." is missing after 2500 ms; failed requests: 500 /api/transactions` |
| API that never answers, or no rows | `"tbody tr..." is missing after 2500 ms` |
| Height that follows the window | `follows the window` |
| Not settled in time | `not settled 30 s after its start` |
| Element missing | `element "..." is missing` |
| Element there but empty | `element "..." is empty (1216x0)` |

Beaten:

- **Sign-in fields in the list.** They call for credentials in the repository, and every login page differs.
- **Waiting for the network to be idle** instead of `ready`. An empty list and an error page are idle too.

### 3. Where it runs: a command, in the consumer's CI

The consumer's release starts its system with its fixtures, signs in, and runs the command in
`mcr.microsoft.com/playwright`, at the tag of its own Playwright version. The files go to a folder of its documentation.

Beaten:

- **A Playwright preset.** Its test runner compares captures with references. Here the capture is the product, and a
  consumer without Playwright tests would have to set up a test suite for a list.
- **The CI runner without the image.** The consumer does not choose its fonts (not run).

### 4. Where it ships: inside `@msqd/lydia`

A `bin` of the package, with `playwright` as an optional peer dependency: the consumer's version decides the browser and
the image's tag. Nothing more to install, and one package to publish, as today. Without Playwright, the command fails:
`Playwright is not installed: add "playwright" to your devDependencies`.

The price: Node code and a Playwright range in a browser library. Runs with a stub, for a consumer without captures:

- **Install.** pnpm and npm add no Playwright and print no warning. The range stays wide: outside it, a Playwright used
  for something else gets a warning from pnpm and a refusal from npm.
- **Bundle.** Vite's output is the same, byte for byte, if Tailwind does not scan the command: it goes outside `dist`,
  and Lydia's own stylesheet excludes it. In `dist`, its words became CSS rules.

Beaten:

- **A package of its own.** No Node code in the library, but one more to install, and two to publish.
- **A plain peer.** pnpm and npm install it by themselves: 19 MB for every consumer, when Lydia is 1.8 MB.

## Consequences

What the consumer maintains:

- a fixture system with fixed dates and a server clock fixed at the same date: "the last 24 hours", counted from the
  server's own time, is empty otherwise;
- the sign-in step, and its account in the CI's secrets;
- the list of screens;
- the release job, with the image's tag equal to its Playwright version;
- the way the files come back to its repository: a commit or a pull request by that job.

A new version of Playwright can change every file at once; between Chromium 159 and 161, none did. `ErrorFallback` is
recognised by its text today: it needs a stable mark. The tarball gains the command's folder,
where [ADR 3](0003-npm-distribution.md) says `dist` and nothing else.

Not tested: a server with a fixed clock, GitHub's runner, another processor (ARM), Firefox and WebKit, a page that
scrolls inside a container, a sign-in through an external provider (the one tested is a form and a cookie), a scale
other than 1.
