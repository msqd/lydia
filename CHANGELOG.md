# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

Versions 0.1.0 to 0.4.0 were internal releases consumed from git as `lydia`, never published to npm. The unscoped
`lydia` package on npm is unrelated. The first npm release is 0.6.0, as `@msqd/lydia`.

<!-- towncrier release notes start -->

## [0.13.0] - 2026-12-26

### Breaking

- `NetworkMap` and `SystemPage` keep no circuit breaker state any more, and are read-only without the new `onCircuitBreakerChange(connection, status)`: the states show with no picker, and the map's scroll box is a tab stop named "Network map". `NetworkEdges` used on its own is read-only without its callback too, and no longer calls it when the state shown is picked again.

  Migration: to keep the pickers, pass the callback, make the change, then pass the new `topology` (to `NetworkEdges` used on its own, the new `connections`; its callback still takes `(from, to, status)`): a picked state shows only then. An open picker also closes, reporting nothing, when that new data leaves in doubt which connection it stands for: connections with the same ends changed, or their number or order did. ([#476](https://github.com/msqd/lydia/issues/476))
- `Transaction.statusCode` and `Transaction.responseTime` are optional and nullable, and `Transaction.status` takes a
  fourth value, `"Abandoned"`. `ResponseStatusBadgeProps["statusCode"]` is optional and nullable too. Code that reads
  either number off a `Transaction`, or `statusCode` off `ResponseStatusBadgeProps`, must handle `undefined` and `null`,
  for example before calling `calculateTpdexScore(responseTime)`; an exhaustive `switch` or `Record` over `status` must
  add `"Abandoned"`. Building transactions needs no change.
  `TpdexBadge` used on its own still reads a missing `responseTime` as 0 ms and shows `~A++`: pass a measured `tpdex` (not
  `null`) as `score`, and without one render no badge if the transaction is abandoned or its `responseTime` is absent, `null`,
  negative or not a finite number.
  A `tpdex` of `null` now reads as absent. It was graded G, and a `tpdex` filter read it as 0; its badge now estimates the
  grade from the response time, where there is one and the transaction was not abandoned, and it matches no bounded
  `tpdex` filter. To keep such a row under the filter, give it a measured `tpdex`. ([#478](https://github.com/msqd/lydia/issues/478))
- `StatCardProps["value"]` is now `ReactNode`, no longer `string | number`. Code that reads it off the props as a `string` or a `number` must narrow it first, for example `typeof value === "number"`. Passing a value needs no change. ([#483](https://github.com/msqd/lydia/issues/483))
- `NavBar`: `User.email` is optional and accepts `null`. Code that reads `email` from a `User` as a `string` no longer type-checks. Migration: handle its absence, for example `user.email ?? ""`. An `email` that is not a string is now left out of the mobile panel, where it was drawn. Without an email, or with a blank one, the panel shows the name alone. ([#484](https://github.com/msqd/lydia/issues/484))

### Added

- `utcDays` on `TransactionsChart`, `TransactionsHistoryView` and `HistorySection` (`history.utcDays` on `OverviewPage`) labels the `7d`, `1m` and `1y` buckets in UTC, for data whose days start at midnight UTC; a `datetime` with a time needs `Z` or an offset. Off by default. `TimeFormatter.formatTick` takes it as a fourth argument. ([#474](https://github.com/msqd/lydia/issues/474))
- `TransactionsChart`, and so `TransactionsHistoryView`, marks a bucket of incomplete data: `OverviewTransaction` takes `partial` and `dropped` (counts by kind). A flagged bucket has a hatched column, a tooltip that says traffic is missing with the drop counts (when the kinds do not all fit, the largest, then `and N more`), and an `Incomplete data` legend that lists the flagged times to screen readers. The hatch colour is the `--color-chart-incomplete` token. ([#475](https://github.com/msqd/lydia/issues/475))
- `TransactionsList`, `TransactionsListPage`, `AlertsPage` and `ExplorerPage` take `columnsFrom`, the list width (640, 768 or 1024 px) from which each column shows, for example `{ date: 640 }`. With it, a list narrower than 1024 px stacks each row on three lines, a fourth when a shown date does not fit, so method, path, status and duration stay readable on a phone. Such a list takes no width from its content: its parent has to give it one (`flex-1 min-w-0` in a flex row), or it collapses in a parent sized to its content, such as `w-fit` or a centred flex item. Without the prop, nothing changes. ([#477](https://github.com/msqd/lydia/issues/477))
- An abandoned transaction shows an "Abandoned" badge in place of its duration, in the list and the detail. A missing
  duration shows "—", and no TPDEX grade is estimated without one. A missing status code shows "—" in the list and in
  the detail's Status field, and nothing on the top line of a closed detail, on purpose; `ResponseStatusBadge` accepts a
  missing `statusCode`. A transaction without a `statusCode` no longer matches a search for "undef" or "null". On a phone,
  the detail's top line wraps onto two lines, or three when the status and the duration do not fit on one, so neither is
  cut off any more. ([#478](https://github.com/msqd/lydia/issues/478))
- `RangeSlider` takes `allowSameValue`, off by default: its two thumbs can then meet to select a single value, and a drag from there moves the thumb on its side: the maximum one to the right, the minimum one to the left. Without it they stay one step apart. ([#479](https://github.com/msqd/lydia/issues/479))
- `TransactionFiltersCard`, the filters sidebar, `TransactionsListFilters` and `TransactionsListPage` take `visibleFacets`, the facets to draw by filter name, and `timePrecision` and `timePresets` for the time facet, which keeps `preset`, `from` and `to` in its filter with presets or at hour precision. `DateRangeFacet` takes `precision` and `presets`. ([#480](https://github.com/msqd/lydia/issues/480))
- `HttpMessage` takes an optional `baselineHeaders`: the headers as received by the proxy, `headers` being those it forwarded. `TransactionMessage`, and so `TransactionDetail` and the views that render it, then show the two as a diff. In the diff, a header value that is not a string is compared and shown as text, `42` being equal to `"42"`; one that has no faithful text, such as a circular object, never reads as unchanged. ([#481](https://github.com/msqd/lydia/issues/481))
- `DetailedTransaction.ttfb` gives the time to first byte of a transaction, in milliseconds. `TransactionMetadata` shows
  it under the duration: a bar for its share of the total time, then the value. Without a share to draw, the value shows
  alone. ([#482](https://github.com/msqd/lydia/issues/482))
- `SystemStorage` and the `storage` of `SystemPage` take `sampledAt`, the time each count was taken (ISO 8601, keyed like `counts`): the card shows its age beside the title, with the exact date and time on hover, and a count of 0 reads "None recorded as of …". `StatCard` takes `aside`, shown at the end of the title's line, after the icon, and its `value` accepts any node. ([#483](https://github.com/msqd/lydia/issues/483))
- `tagEntriesOf(transaction.tags)` gives the tags as `[key, value]` entries; anything that is not an object, `null` and an array included, reads as no tags.

### Changed

- Lydia states its supported browsers: Chrome and Edge 111, Safari 16.4 and Firefox 128, and later, the floor of Tailwind CSS 4, which its styles already needed. Nothing to change in your application if your users are within it. Lydia ships no polyfills: for an older browser, your build has to add the missing APIs, and the styles still need these versions. ([#311](https://github.com/msqd/lydia/issues/311))
- `DateRangeSelector` with presets or at hour precision: the presets are one joined bar on a single line, and the inputs have visible labels, one calendar icon each, and stack by the component's width.
  `countActiveFilters` counts a time range as one filter.
  `DateRangeSelector` shows the `from` and `to` of a custom range in the viewer's time zone, whatever `startDate` and `endDate` hold, and while the range stays valid an edit keeps the other bound's instant. Dates stored at the other precision are shown at this one. The facet's reset link shows for a stored `preset`, `from` or `to`, with or without the new props. ([#480](https://github.com/msqd/lydia/issues/480))

### Fixed

- `PerformanceFacet` can select any rating alone, both thumbs on it. Both thumbs are now included: the left one no longer leaves its own rating out, so thumbs on A+ and A select A+ and A. A saved filter keeps its bounds; its left thumb is drawn on the first rating they include. ([#479](https://github.com/msqd/lydia/issues/479))
- `DateRangeSelector` no longer erases a half-typed year (hour precision) or emits a bound for it (day). ([#480](https://github.com/msqd/lydia/issues/480))
- `TransactionDetail` and `TransactionMetadata` no longer crash on `tags: null`. A string, an array or any other value that
  is not an object now reads as no tags in both, in the facets and in the tag filter, not as tags named after its indexes. ([#576](https://github.com/msqd/lydia/issues/576))

## [0.12.0] - 2026-12-24

### Added

- The network topology types `NetworkEntrypoint`, `NetworkProxy`, `NetworkEndpoint`, `NetworkConnection`,
  `NetworkTopology` and `SystemDependency` can be imported from `@msqd/lydia/Models`. ([#366](https://github.com/msqd/lydia/issues/366))

### Changed

- `JsonTreeView` and `SystemSettings` open at most 2,000 rows by themselves, across the whole tree; past that, nodes
  start closed under the note "Large document: some items start collapsed.". New `data`, `expandedDepth` or
  `initiallyExpanded` after mount now opens and closes the nodes the user has not toggled, and rows added by "Show more"
  start closed, in every document. ([#183](https://github.com/msqd/lydia/issues/183))
- `TransactionsHistoryView` shows mean duration and error rate side by side, each value under its label, in a description list. The labels lose their colon: "Mean duration:" is now "Mean duration", and "Errors:" is now "Errors". ([#337](https://github.com/msqd/lydia/issues/337))
- A body typed `text/xml`, `application/xml` or `+xml` with no filename from the server now downloads as `file.txt` instead of `file.xml`, as HTML, script and SVG bodies do: a browser can open XML as a page. ([#357](https://github.com/msqd/lydia/issues/357))

### Fixed

- A `Dialog` open at its first render no longer breaks a server render: the server leaves it out, and it opens once hydrated, without a hydration mismatch. A `Drawer` with its backdrop, open at its first render directly inside a Headless UI `Transition` with no `as`, no longer empties the page while hydrating. `unmount={false}`, `static` and `open={true}` are still not supported in a server render (#504). The remaining limits are in [the README of `Dialog`](https://github.com/msqd/lydia/blob/v0.12.0/src/Components/Dialog/README.md#server-rendering). ([#354](https://github.com/msqd/lydia/issues/354))
- The header of a `TransactionMessage` now shows the size a card states for its body: `source.size` (body shown from its `source` only), else `message.size`, else `Content-Length`. It can now appear where only `Content-Length` is known, for any body, or only `source.size`, and it can change for a body shown from its `source`. The preview notice of a large body still counts its text. `findHeader` no longer throws on malformed headers. ([#364](https://github.com/msqd/lydia/issues/364))
- The focused small-screen select of `Tabs` keeps its gray border and shows the focus ring of the desktop tabs. ([#380](https://github.com/msqd/lydia/issues/380))
- A toast `duration` that is not a number from 0 to 2147483647 now gives the provider's `defaultDuration` (5000 for an invalid `defaultDuration` or a `<Toast>` used alone). Before, `NaN` (or `null` on a `<Toast>` alone or through `updateToast`) never closed, values below 0 or above 2147483647 (`Infinity` included) were not respected, and a numeric string such as `"3000"` closed after 3 s: it now closes after the default. ([#397](https://github.com/msqd/lydia/issues/397))
- NetworkMap no longer draws overlapping proxies, endpoints or circuit breaker pickers on top of each other: they are stacked apart, the map grows to hold them, and no edge line is painted over a picker. NetworkEdges used on its own also stacks apart the overlapping pickers of a column, and draws every line under the pickers. ([#412](https://github.com/msqd/lydia/issues/412))
- `DataTable` keeps the selected row's bar when the first column has its own shadow or is hidden at some widths. Safari is the exception: it paints no shadow on a table row, so both cases still lose the bar there. ([#414](https://github.com/msqd/lydia/issues/414))
- A keyboard user can reach and scroll the headers of a transaction message: the box takes focus and is named "Request headers" or "Response headers". ([#421](https://github.com/msqd/lydia/issues/421))
- `DataTable`: a click or a key press in a `Select` list, a `Dialog` or a `Drawer` with a backdrop, opened from a cell, no longer opens the row, moves the row focus or gets its default action prevented. The row no longer stops such a click either: one on a `Select` option, or outside the panel of a `Dialog` or a `Drawer`, now reaches an `onClick` on the table or above it. Clicks inside the panel still do not. ([#427](https://github.com/msqd/lydia/issues/427))
- A toast's `onClose` no longer fires twice under React StrictMode. As in 0.11, it is not called for a toast dropped
  by `maxToasts`, cleared by `clearAllToasts()` or unmounted with its provider. ([#431](https://github.com/msqd/lydia/issues/431))
- The date range facet names its group of date inputs after its `title`, so a screen reader announces it. ([#446](https://github.com/msqd/lydia/issues/446))

## [0.11.0] - 2026-12-20

### Breaking

- Nested `ToastProvider`s share the outermost one's container and context: the toasts of an inner provider show in the outer container, and its `defaultDuration`, `maxToasts` and `position` are ignored. Migration: set them on the outermost provider. ([#245](https://github.com/msqd/lydia/issues/245))
- The state picker of an editable `CircuitBreakerStatus` is a `Select`: its states are the `option`s of a `listbox` rendered in a portal (they were `button`s inside the component). A test or selector that picks a state with `getByRole("button", …)` or looks for it within the component's container must query the `option` on the whole screen; the trigger is a button named "Circuit breaker state". ([#246](https://github.com/msqd/lydia/issues/246))
- `WideBarChartProps.labelOption.rich` is typed as ECharts' bar label `rich` option (`BarSeriesOption["label"]["rich"]`), was `Record<string, any>`. A consumer passing `rich` entries outside that type gets a `tsc` error after upgrading: fix the entries to ECharts' rich text style fields (`color`, `fontSize`, `padding`…), or cast them. ([#252](https://github.com/msqd/lydia/issues/252))
- `ButtonGroup` is now a radio group (`role="radiogroup"`, each option `role="radio"` with `aria-checked`, one tab stop, arrow keys move and select) and takes a required `label` prop naming it. Migration: add `label` (for example `<ButtonGroup label="Time range" … />`); a blank, missing or non-string `label` falls back to a passed `aria-label`, and a passed `aria-labelledby` is kept. The `ComponentProps<"span">` it extends no longer includes `onChange` and `defaultValue`. Arrow keys and Space pressed on an option, with or without a modifier, stop at the group: the group's own `onKeyDown` gets them, but a React `onKeyDown` on an ancestor and a listener on `document` or `window` do not (a native listener on an element inside the React root still does); Enter still bubbles. To keep a page-wide shortcut, listen through `ButtonGroup`'s `onKeyDown`, or in the capture phase. ([#258](https://github.com/msqd/lydia/issues/258))
- `DateRangeSelector` is a `fieldset`, and `DateRangeSelectorProps` extends the props of a `fieldset`. A `ref` or a handler typed for a `div` must now be typed for a `fieldset`, and `disabled` disables every control of the selector.

  `MultipleChoiceFacet` repeats its `title` and each class label in a visually hidden `legend`, so `getByText(title)` matches twice. Query with `{ ignore: "legend" }`. ([#384](https://github.com/msqd/lydia/issues/384))
- `Checkbox` wraps its box and label in an inner row of its own, inside the container `containerProps` reaches. Layout classes passed in `containerProps` no longer lay out the box and label: flex (`gap-x-*`, `items-*`, `flex-row-reverse`, `flex-col`), grid, `contents`.

  `FacetResetLink` renders a `button` instead of a `href="#"` link, so its role changes from `link` to `button`. A role query, a selector or an `a` style that targets it must follow. ([#385](https://github.com/msqd/lydia/issues/385))

### Added

- Add `Menu`, an actions menu on the menu button pattern: a trigger, items that run an `onClick` or follow an `href`, left or right alignment. `NavBar`'s user menu now renders through it with the new look (bordered panel, primary-tinted active item); a `NavBar` with no `userNavigation` now disables its user menu button instead of opening an empty panel. ([#295](https://github.com/msqd/lydia/issues/295))
- Add a `Select` component, a pick-one control built on the listbox pattern: the chosen option is exposed to assistive technology, each option may carry a coloured icon. Its list renders in a portal under the trigger, so a scrolling or `overflow-hidden` parent never clips it. `renderValue` and `triggerClassName` size and fill its trigger. While the trigger is scrolled out of its scroll container or the viewport, the open list is hidden, so it never floats outside the box that clipped the trigger; it shows again, still open and with focus kept, when the trigger comes back. ([#383](https://github.com/msqd/lydia/issues/383))

### Fixed

- The `NetworkMap` shows a thin horizontal scrollbar where it overflows its box (a phone), and wastes no room: its first column starts at the card's content edge, the card padding is 12 px at every width (was 40 px on a phone, 48 px from `sm`) and the map keeps no side margin of its own (was 30 px). ([#162](https://github.com/msqd/lydia/issues/162))
- `SystemDependencies` and `SystemStorage` show "No dependencies" and "No stored items", a small muted icon above a centred sentence, when they have nothing to list; the storage backend line stays. A missing or `null` `dependencies` or `counts` counts as empty instead of throwing. ([#239](https://github.com/msqd/lydia/issues/239))
- Toasts: the container is a `<section>` (a `region` landmark named "Notifications") and Alt+T moves focus to the close button of its first toast; Escape dismisses the focused toast; `maxToasts` never drops a persistent toast (`duration: 0`); a long message wraps, and a stack taller than the screen scrolls instead of being clipped. Nested providers share one container, so they add no second Notifications landmark. ([#245](https://github.com/msqd/lydia/issues/245))
- The circuit breaker state picker of `CircuitBreakerStatus` is a listbox: it opens by keyboard, closes with Escape, announces the current state, and its list is no longer clipped by the network map, which loses the empty band it reserved under it. ([#246](https://github.com/msqd/lydia/issues/246))
- Inline SVG icons are no longer announced as unnamed graphics: decorative ones (the date input's calendar) are hidden from assistive technology, the toast status icons are named (Success, Error, Warning, Information) and the network map's connections graphic is titled. ([#255](https://github.com/msqd/lydia/issues/255))
- A selected `DataTable` row (the transactions list included) is tinted `bg-slate-50`, as a hovered row is, and carries a 4 px primary bar on its first cell, so the path text on it passes the 4.5:1 contrast of WCAG AA (4.62:1, was 4.41:1) and the bar tells a selected row from a hovered one. ([#290](https://github.com/msqd/lydia/issues/290))
- Groups of controls in `MultipleChoiceFacet` and `DateRangeSelector` are now a native `fieldset` with a `legend` (visually hidden in the facet; in the selector, given a `label`, the label and its error, the group named by the label alone); `DateRangeSelectorProps` extends the props of a `fieldset`. `Colors` drops a redundant `role="table"`, and `BodyPreview` is a named region. ([#384](https://github.com/msqd/lydia/issues/384))
- Make every clickable non-button reachable and usable by keyboard (Tab, Enter, Space). `JsonTreeView` clickable values, the `Checkbox` row, `TransactionsExplorerSidebar` rows and `AlertsPage` rows are now buttons or native label clicks. The look is unchanged. The three Biome rules `useKeyWithClickEvents`, `noStaticElementInteractions` and `useValidAnchor` are errors.

  A click anywhere in a `Checkbox` container ticks the box once and focuses it, its padding, its extra height and an empty grid track included, and never spills onto the controls around the container, whatever position `containerProps` gives it (a `static` class or style, `contents`, `absolute`, `fixed`, `sticky`). ([#385](https://github.com/msqd/lydia/issues/385))

## [0.10.0] - 2026-12-19

### Breaking

- `ExplorerPage` and `AlertsPage` no longer filter, sort, search or paginate: a consumer backed by a paginated API passes them one page of results. `useClientSideTransactions` stays the in-memory fallback.

  Migrate `ExplorerPage`:

  - Replace `transactions` (every transaction) with `endpoints`, the tree's counts per API and path (`{ apiName, segments, count }`; `endpointsOf(transactions)` from `@msqd/lydia/Models` derives them in memory; the `EndpointCount` type is exported from `@msqd/lydia/Models` and `@msqd/lydia/Elements/Transactions`), and `transactions`, now only the transactions of `selectedPath`, in the order to show.
  - Pass the list props (`page`, `total`, `pageCount`, `itemsPerPage`, `onPageChange`, `isLoading`, `filters`, `search`, `onResetFilters`, `searchSlot`, `filtersSlot`, `favorites`, `onFavoriteChange`), which the page forwards to its list.
  - A row click no longer opens the drawer by itself: 0.9 kept the selection in the page and found the detail in `transactions`. The drawer now opens on `selectedTransaction`, the full `DetailedTransaction`: fetch the detail when `onSelectTransaction` reports an id (an id to object change for a deep link: read the id from the URL, fetch, pass the object). `selectedTransactionId`, new in 0.10, only highlights the row. The drawer opens only on a controlled `selectedTransaction`: the `ControlledSelectedTransaction` story shows the wiring (`onSelectTransaction(id)`, load the detail, pass it as `selectedTransaction`). It follows the same rule as the other selection props: pass `null` from the first render (not `undefined`), then the object, then `null` to close; left `undefined` at the first render, the page ignores it and never opens the drawer.

  Migrate `AlertsPage`: pass the selected alert's `transactions` and the same list props; fetch them when `onSelectAlert` reports the alert. The page used to build the search field and the filters itself: put them in `searchSlot` and `filtersSlot`. `Alert.transactions` is no longer read and is `@deprecated`.

  `TransactionsExplorerSidebar` and `buildApiTree` take `endpoints` instead of `transactions`: wrap yours in `endpointsOf(...)`, or return the counts from your API. New exports: `endpointsOf`, `EndpointCount` and the `TransactionsListDataProps` type.

  The tree reads `endpoints` as a server sends them: an `apiName` that is not a string, or is empty once whitespace and C0 controls are ignored, is `unknown-api` (`apiNameOf`), a `count` that is not a finite non-negative number is 0, and `segments` are split on `/` with empty ones dropped; an entry that is not an object is dropped. `{...useClientSideTransactions(rows)}` spreads onto either page: the fields only the hook returns (`facets`, `onFiltersChange`, `onSearchChange`, typed as the exported `ClientSideOnlyProps`) are ignored. `ExplorerPage` passes on only its list props and drops any other key, so a page object from your API can be spread onto it without reaching the DOM; `AlertsPage` forwards other props to its root element, so strip API-only keys before spreading a page object onto it.

  ([#228](https://github.com/msqd/lydia/issues/228))

### Added

- Add `selectedPath`/`onSelectPath` and `selectedTransactionId`/`onSelectTransaction` (the id only highlights the row; the drawer opens on `selectedTransaction`, the full transaction, which follows the same rule) to `ExplorerPage`, and `selectedAlertId`/`onSelectAlert` to `AlertsPage`, so a consumer can deep-link to a selection. The mode is fixed at the first render, as for React inputs: a selection prop (`selectedTransaction` included) that is not `undefined` then is controlled for the page's life (`undefined` and `null` afterwards both mean no selection); omitted, the page keeps the selection itself, ignores later values and logs a development-only `console.error` the first time. The handler fires on every user selection in both modes. From a router, pass `null`, not `undefined`, for no selection (`param ?? null`; `null` too for `selectedTransaction` until the detail arrives): a value that arrives after the first render (the Next.js Pages Router before `isReady`) is ignored, with that warning. A server render of a deep link renders the page without its drawer, which opens once the page is hydrated. ([#227](https://github.com/msqd/lydia/issues/227))
- Publish JS source maps in `dist`, with their sources embedded as `lydia://src/<file>` URLs, so stack traces in a consumer app point back at the Lydia sources in Vite dev and in Node with `--enable-source-maps`. ([#231](https://github.com/msqd/lydia/issues/231))
- `HttpMessage` takes an optional `mediaType` and `source`; `TransactionMessage` renders a body given only as a `source`. ([#233](https://github.com/msqd/lydia/issues/233))
- `Models/System` now also exports the topology types `NetworkTopology`, `NetworkConnection`, `NetworkEntrypoint`, `NetworkProxy`, `NetworkEndpoint` and `SystemDependency`, importable from `@msqd/lydia/Models/System`. `Elements/System` still re-exports them. ([#236](https://github.com/msqd/lydia/issues/236))
- `apiNameOf(value)`, exported from `@msqd/lydia/Models` and the package root, is the rule the endpoint tree and the in-memory wiring share for an `apiName` from raw data: it returns the value verbatim, or `unknown-api` when the value is not a string, or is empty once whitespace and C0 controls are ignored. ([#371](https://github.com/msqd/lydia/issues/371))

### Changed

- Lydia is built with TypeScript 7. The emitted declarations are the same except for the exact type of the deprecated `TransactionsChart` and `SummaryPerformancesChart` (now `typeof` the current components) and the member order of two chart option unions. ([#161](https://github.com/msqd/lydia/issues/161))
- `SystemPage` keeps every view mounted, the unselected ones hidden, so circuit breaker edits in the topology and the "Show more" and expand state of the settings survive a tab switch. ([#194](https://github.com/msqd/lydia/issues/194))
- Dates, percents, durations and file sizes are written through one formatting module, in the viewer's locale. Counts follow it in the chart tooltips and the transactions chart's bar labels, in the JSON tree's show-more and remaining labels and its "N of M shown", and in the line count of the performance metrics. Every other count still prints raw, for instance the paginator, the explorer tree and facet counts, the alert count, stat cards and the collapsed JSON node summary. In the transactions list, a date under an hour old still reads as an English relative date (`5 minutes ago`). Durations gain a space before the unit (`1.2 s`, `120 ms`, where 0.9 printed `1.2s`, `120ms`), tenths of a millisecond below 1 ms, and minutes and hours from 60 s (`2 min 5 s`); an invalid duration reads `—`. Circuit-breaker, trend and file-size figures follow the locale too.

  The public type of `WideBarChartProps.labelOption.formatter` and the return type of `createWideBarSeries` widen from `string` to `string | ((params) => string)`, so bar labels can follow the locale; existing string formatters still type-check. ([#213](https://github.com/msqd/lydia/issues/213))
- `HttpMessage.contentType` is deprecated in favour of `mediaType`, which decides how the body is shown; it keeps working. ([#233](https://github.com/msqd/lydia/issues/233))
- `TransactionsHistoryView` moves to `Elements/Charts`: import it from `@msqd/lydia/Elements/Charts`. `@msqd/lydia/Pages/Overview/Sections/Components` still re-exports it, `@deprecated`, until 1.0. ([#235](https://github.com/msqd/lydia/issues/235))
- A downloaded body is named by one rule: the `Content-Disposition` filename, else `file` with the extension of its media type (`image/jpeg` gives `file.jpg`, an unknown type `file.bin`), for the preview, the PDF, the image and the file card alike. The visible names change: `body.txt` becomes `file.txt`, `image.png` becomes `file.<ext>` (`file.png` for a PNG), and a source card without a filename, once named `""`, is `file.<ext>`. A body typed as a page or a script (`text/html`, `application/xhtml+xml`, `application/javascript`, `text/javascript`, `application/x-javascript`, `application/ecmascript`, `text/ecmascript`, `image/svg+xml`) is named `file.txt` without a filename, and an image named from a data URL takes the type the data URL declares first. Every body size reads through the file-size formatter (`2 kB`), and a size of 0 reads `0 byte` instead of nothing. A size given on the message wins over `Content-Length`; `ContentRenderer` gains a `size` prop for it. A `null` or blank `Content-Disposition`, size or `Content-Length` counts as absent. ([#237](https://github.com/msqd/lydia/issues/237))

### Fixed

- A `Drawer` open at the first render no longer throws in a server render where `window` is defined (a jsdom test, for one): the server output leaves it out, and it opens once the page is hydrated. ([#227](https://github.com/msqd/lydia/issues/227))
- A JSON object body over 2 MB now starts folded on the transaction detail page, as its preview shows; `TransactionMessage` and `ContentRenderer` share one rule for the kind of a body. ([#233](https://github.com/msqd/lydia/issues/233))
- A `ContentRenderer` given a `null` source, as a JSON backend sends an absent one, no longer throws: it treats the source as absent, so a `null`, `undefined` or empty-string content renders "Empty body". ([#361](https://github.com/msqd/lydia/issues/361))
- A transaction whose `apiName` is not a string, or is empty once whitespace (no-break space included) and C0 controls (U+0000 to U+001F) are ignored, is now grouped under `unknown-api`, in the endpoint tree and by `apiOf`, `endpointsOf` and `isUnder`. 0.9 grouped there only a falsy `apiName` (e.g. missing, `null`, `""`, `0`): its `apiOf` returned any other unchanged, so `"  "` or a name of only U+0001 had an API node of its own, possibly invisible, and a non-string name such as `42` could make the tree throw. ([#362](https://github.com/msqd/lydia/issues/362))
- The small-screen `<select>` of a `Tabs` with a `linkComponent` now switches the tab: without an `onChange`, choosing a tab that has an `href` follows its link, as a click does. With an `onChange`, nothing changes: it still receives `via: "select"` and routes the select itself. ([#374](https://github.com/msqd/lydia/issues/374))
- A collapsed array in the JSON tree now closes with `]` instead of `}`, and a count of one reads `1 property` or `1 item`. ([#375](https://github.com/msqd/lydia/issues/375))

## [0.9.0] - 2026-12-09

### Added

- `Tabs` takes an optional `idPrefix` (default: a generated value) that gives each tab a stable id and an `aria-controls`, and the exported `getTabPanelProps(idPrefix, id)` returns the `id`, `role`, `aria-labelledby` and `tabIndex` of a panel rendered outside `Tabs`, so that its accessible name is its tab. The tab list takes an `aria-label` or `aria-labelledby`, which now land on the tab list and no longer on the group `div`, and the small-screen `<select>` a `selectLabel` ("Select a tab" by default). `SystemPage` uses them: its panel is named after its tab and its tab list is named "System views". `TabChangeVia` and `TabChangeDetails` are documented. ([#172](https://github.com/msqd/lydia/issues/172))

### Changed

- CacheBadge now shows MISS for `cached: false`; a cache status it does not recognise shows nothing. The detail page shows the cache field for a legacy `cached: false` (a `cacheStatus: "miss"` already showed it) and hides it for an unrecognised status (it showed an UNKNOWN badge). The legacy `cached: true` title reads "Cache HIT". A non-boolean `cached` (such as `null` or `1`) used to count as a hit or a miss by its truthiness; it now reads as absent, under "Not reported". An unrecognised status counts as "Not reported" in the facet and the filter. ([#215](https://github.com/msqd/lydia/issues/215))
- The transactions list and the transaction detail are Elements, `TransactionsList` and `TransactionDetail` in `@msqd/lydia/Elements/Transactions`, which `TransactionsListPage`, `TransactionsDetailPage`, `ExplorerPage` and `AlertsPage` render; `TransactionsList` is the embedded list, with `searchSlot` and `filtersSlot` for a heading, a search field and a filters sidebar. `TransactionMetadata`, `TransactionMessage`, `DownloadButton`, `DownloadLink`, `BodyPreview` and `ContentRenderer` moved there too, with the new `TransactionsListHeader` and `TransactionsListFilters` that wrap its heading, search field and filters sidebar: the old `Pages/Transactions/Detail` and `Pages/Transactions/Detail/Components` paths still work and are marked `@deprecated`, as is the `variant` prop of `TransactionsListPage`. The layer guard now also fails on a page importing another page's folder.
  The package root `@msqd/lydia` now also exports `TransactionsList`, `TransactionDetail`, `TransactionsListHeader`, `TransactionsListFilters`, `TransactionMetadata`, `TransactionMessage`, `DownloadButton`, `DownloadLink`, `BodyPreview`, `ContentRenderer` and `ContentSource`, with their `…Props` types, through `Elements`.
  Augmenting a prop interface through an old deprecated path extends only its deprecated subinterface, not the props the component reads: augment `@msqd/lydia/Elements/...` instead. ([#226](https://github.com/msqd/lydia/issues/226))
- The domain-typed charts (`TransactionsChart`, `SummaryPerformancesChart`, `createThinBarSeries`, `createWideBarSeries`, `ChartTooltipFormatter`) move to `@msqd/lydia/Elements/Charts` and `PerformanceFacet` to `@msqd/lydia/Elements/Facets`, since they are typed on the domain models. The old subpaths `@msqd/lydia/Components/Charts`, `@msqd/lydia/Components/Facets` and `@msqd/lydia/Components/Facets/Variants` re-export them as deprecated until 1.0, and the package root is unchanged. Augmenting a prop interface through `@msqd/lydia/Components/Charts` extends only its deprecated subinterface, not the props the component reads: augment `@msqd/lydia/Elements/Charts` instead. ([#229](https://github.com/msqd/lydia/issues/229))

### Fixed

- The in-memory `time` filter now reads hour ranges, presets (`"24h"`, with an optional `now` in the criteria) and stored `from`/`to` like `resolveDateRange`, and `readDates` keeps `preset`, `from` and `to`. A bound that is not a date, a reversed range or an unknown preset is reported with `console.error` and matches nothing, where it used to match everything. ([#190](https://github.com/msqd/lydia/issues/190))
- A link, button, field or switch inside a clickable `DataTable` row now acts on its own keys and clicks: Enter and Space no longer open the row, arrows, Home and End move the caret in an input instead of the row focus, and a mouse click no longer opens the row. The label of a control counts as the control. A click on a control inside a row now also reaches the handlers above the table: the row no longer stops it. ([#192](https://github.com/msqd/lydia/issues/192))
- The date range selector renders any value it is given, such as one parsed from a tampered URL: a field that is not a string reads as empty, and a value that is not an object reads as `{}`. ([#205](https://github.com/msqd/lydia/issues/205))

## [0.8.0] - 2026-12-08

### Breaking

- `ToastProvider` now renders its toasts through `ToastContainer`: its wrapper carries `data-testid="toast-container"` (a bare `<div aria-live="polite">` before), so DOM snapshots taken under a `ToastProvider` change, and an app that also renders its own `ToastContainer` now finds two `toast-container` test ids, to be told apart by scope. The provider's context value is memoised, so consumers of `useToast` no longer re-render when the provider re-renders with unchanged toasts. ([#14](https://github.com/msqd/lydia/issues/14))

### Added

- Add an `info-50` to `info-900` colour scale to the theme (a copy of Tailwind blue), used by the `Toast` info type, the info alerts, `PerformanceMetrics`, the `RateBadge` ring of the overview summary and the transactions explorer sidebar, in place of raw `blue-*`. The `Colors` component shows it as a fifth ramp. ([#19](https://github.com/msqd/lydia/issues/19))
- Export `useClientSideTransactions` and its `ClientSideTransactions` and `ClientSideTransactionsOptions` types from `@msqd/lydia/Elements/Transactions` and the package root. The hook now lives in `src/Elements/Transactions/`. ([#48](https://github.com/msqd/lydia/issues/48))

### Changed

- The info surfaces (`Toast` info, the info alerts, `PerformanceMetrics`, the overview `RateBadge` ring, the transactions explorer sidebar) no longer follow `--color-blue-*`: override `--color-info-*` to re-theme them. ([#19](https://github.com/msqd/lydia/issues/19))
- The current button of a `ButtonGroup` is painted with `primary-*` instead of Tailwind `blue-*`: by default it turns from bright blue to the theme's navy, and a re-defined `--color-primary-*` moves it. ([#19](https://github.com/msqd/lydia/issues/19))
- The [Storybook](https://msqd.github.io/lydia/) root documents the latest release, and `main` moves to [`/next/`](https://msqd.github.io/lydia/next/). Each says which version and commit it documents, in the sidebar title and under the Documentation page title. ([#47](https://github.com/msqd/lydia/issues/47))
- Import `useClientSideTransactions` from `@msqd/lydia/Elements/Transactions` (or the package root): the re-export from `@msqd/lydia/Pages/Transactions/List` is deprecated. ([#48](https://github.com/msqd/lydia/issues/48))

### Fixed

- The transaction detail shows durations like the list does, `1.2s` from 1000 ms on and milliseconds below, in its header and its Duration field. Its summary and duration no longer remount on each render, nor does the date input's icon. ([#43](https://github.com/msqd/lydia/issues/43))

## [0.7.0] - 2026-12-07

### Breaking

- `TransactionsListPage` draws its loading and empty states through `DataTable`: the table header is now shown, "Loading transactions…" is gone (placeholder rows and a hidden "Loading" status take its place), and "No transactions yet." and "No transactions match these filters." (with "Reset filters") are now a row of the table. ([#2](https://github.com/msqd/lydia/issues/2))
- `DataTable` now renders a visually hidden `role="status"` element right after the `<table>`, as its sibling: a parent that styles its children with `space-y-*`, `divide-y` or `last:` sees it. An empty table now draws one "No data" row, where it drew no row; `emptyState` replaces the text, and any falsy value except `0` falls back to "No data". ([#2](https://github.com/msqd/lydia/issues/2))
- `JsonTreeView` draws an expanded array or object 500 children at a time: past 500, a "Show N more" button adds the next batch and an "N of M shown" label follows the rows, where every child was drawn at once. ([#137](https://github.com/msqd/lydia/issues/137))
- A `Tabs` tab without an `href` is now a `<button type="button">`, not an `<a href="#">`; a tab with an `href` is still an `<a>`. A selector, style or test that targets `a` for a tab without an `href` no longer matches. ([#151](https://github.com/msqd/lydia/issues/151))
- Every card `TransactionsHistoryView` draws, the aggregate "Transactions" card of `HistorySection` and the endpoint cards of `OverviewPage` included, leads with a health badge beside the title and a "Speed (TPDEX)" label on the TPDEX figure. With no traffic the TPDEX badge and its average line are gone, and "Mean duration" and "Errors" read "n/a" in place of whatever they showed. The "Errors" figure of a card with traffic changes too: it prints the worse of `errors.rate` and `errors.count / count`, rounded down (up when the card is unhealthy), so `0.0099` read "1.0%" and reads "0.9%", and 500 errors in 1000 requests at a rate of `0.02` read "2.0%" and reads "50.0%" (capped at 100%). ([#155](https://github.com/msqd/lydia/issues/155))
- At day precision, a `DateRangeSelector` value is now judged on the instants its two filled bounds name, to the minute. A pair that does not resolve to a range ending after it starts (a date that does not parse such as `2026-02-30`, a date paired with a date-time, or two date-times that do not end after they start) shows "Enter a valid date range", where it showed no error; a pair that showed "Start date cannot be after end date" keeps it unless it resolves to a valid range. A DST gap moves the skipped hour forward: in New York, `2026-03-08T02:30` to `2026-03-08T03:00` now shows the error, and `2026-03-08T03:15` to `2026-03-08T02:45` no longer does. ([#156](https://github.com/msqd/lydia/issues/156))
- `NetworkMap` now resets its local circuit breaker edits whenever it receives a new `connections` array, even with equal content; at 0.6.1 it ignored a later `connections` and the edits survived re-renders. A dashboard that re-renders with a fresh array (on each poll, for instance) loses the user's toggles: pass a stable (memoized) array to keep them. ([#158](https://github.com/msqd/lydia/issues/158))

### Added

- `DataTable` draws an empty state (`emptyState`, "No data" by default) and a loading state (`isLoading`: up to 10 placeholder rows, `aria-busy`), and announces them through a `role="status"` region that says "Loading", then `emptyAnnouncement` when a load ends empty. ([#2](https://github.com/msqd/lydia/issues/2))
- `ErrorFallback` (`Components/ErrorFallback`): the fallback page of an error boundary, with "Try again", a "Home" link through `linkComponent`, an optional "Report" action (`onReport`) and, only with `showDetails`, the error as `name: message` then its stack trace (or a safe text when it cannot be described). It takes `error` and `resetErrorBoundary` like `react-error-boundary`'s `FallbackProps`, without depending on it. `ErrorFallback` and its props type `ErrorFallbackProps` are exported from `@msqd/lydia/Components/ErrorFallback`, `@msqd/lydia/Components` and `@msqd/lydia`. ([#152](https://github.com/msqd/lydia/issues/152))
- `ContentRenderer` takes a `mediaType` (`application/json; charset=utf-8`, parameters ignored) that decides how the body is shown, and a `source` (`ContentSource`: `url`, `size?`) for a body kept by the consumer. An image from a source is drawn from its URL; any other body is a dashed file card with its filename (else "Binary content, not shown." for a binary body and "Content not shown." for JSON, XML, text and HTML, and for an image whose URL is refused), media type and size ("size unknown" when absent) and a download link by URL. Lydia fetches nothing, and a `javascript:` or `data:` URL is never made a link. New public exports: `mediaTypeKind`, `mediaTypeEssence` and `MediaTypeKind` from `@msqd/lydia`, `@msqd/lydia/Models` and `@msqd/lydia/Models/Http`, `ContentSource` from `@msqd/lydia/Pages/Transactions/Detail`. `content` and `contentType` are deprecated but keep working. ([#153](https://github.com/msqd/lydia/issues/153))
- `SystemSettings`, `SystemStorage` and `SystemDependencies` Elements (`Elements/System`): the settings tree, the storage backend with its counts, and the name-sorted dependency list. Their props types `SystemSettingsProps`, `SystemStorageProps` and `SystemDependenciesProps`, and the `SystemDependency` type of a dependency entry, are exported with them from `@msqd/lydia/Elements/System`, `@msqd/lydia/Elements` and `@msqd/lydia`. ([#154](https://github.com/msqd/lydia/issues/154))
- `DateRangeSelector` gains opt-in `precision="hour"` and `presets`: relative presets (1 h, 24 h, 7 d, 30 d) as pressed-state chips, an hour-precision `datetime-local` range under Custom, and ISO 8601 `from` / `to` bounds (`[from, to)`, local offset) with the selected `preset` in the value. Day precision without the new props is otherwise unchanged (see Breaking), except that a value already carrying `preset`, `from` or `to` becomes a custom range on an edit. Custom keeps the exact range of the preset it follows. Store a custom range as `preset: "custom"` with its `from` and `to`: the component restores it with the inputs filled from them (when `startDate` and `endDate` are empty) and Custom pressed (when presets are shown), and `resolveDateRange` prefers them over the floored inputs, when they are ISO 8601 date-times with an offset that name a real date and time (not `2026-02-30` nor `T24:00`) and `from` is before `to` to the second (anything else falls back to the inputs). With both inputs filled, a range that does not resolve to both bounds shows an error: an empty or reversed hour range, judged on the instants the inputs name, which emits no bounds, or a value that does not parse. New public exports: `resolveDateRange(range, now?)`, which turns a stored `DateRange` (its `preset`, or its `from` and `to`, or its `startDate` and `endDate`) back into `{ from, to }`; `parseLocalDateTime`, `formatLocalDateTime` and `formatLocalISO`; and the types `DatePrecision`, `DatePresetKey` and `DateRange`. Import the functions and the three types from `@msqd/lydia/Models/Filters`, `@msqd/lydia/Models` or `@msqd/lydia`. `DatePrecision` and `DatePresetKey` are also exported from `@msqd/lydia/Components/Inputs` and `@msqd/lydia/Components`; `DateRange` was already exported from `@msqd/lydia/Components/Inputs`: it is now defined in `Models/Filters`, with the optional `preset`, `from` and `to` added. ([#156](https://github.com/msqd/lydia/issues/156))
- `HeadersDisplay` takes an optional `baseline`: it then marks each header row unchanged, removed (`-`) or added (`+`), comparing names ignoring case and values per occurrence. ([#157](https://github.com/msqd/lydia/issues/157))
- `SystemPage` shows the settings, storage and dependencies views as tabs next to the topology, in the page header. `settings`, `storage` and `dependencies` are optional and a tab without its data is not rendered; `selectedTab` / `onSelectTab` control the selection, which is uncontrolled when omitted, and the type `SystemTab` (`"topology" | "settings" | "storage" | "dependencies"`) is exported from `@msqd/lydia/Pages/SystemPage`, `@msqd/lydia/Pages` and `@msqd/lydia`. Without them the page renders as before, with no tabs. `SystemPage` renders only the selected view: switching tabs unmounts `NetworkMap`, so coming back to the topology drops the local circuit breaker edits, and coming back to the settings drops the rows revealed by "Show more" and collapses the settings tree. ([#159](https://github.com/msqd/lydia/issues/159))

### Changed

- `Tabs` takes a `linkComponent`, so tabs with an `href` route through the consumer's router link without a page reload. With a `linkComponent`, the arrow keys only move focus, and Enter, Space or a click activates the link; without one, tabs keep selecting on the arrow keys. A Ctrl or Cmd click opens the link elsewhere but still selects the tab in the current window (a middle click does not), Enter and Space carry their modifiers into the click, and a held key activates once. A modified Enter dispatches a modified click, and whether it opens a new tab is the browser's call (Firefox may treat a dispatched click as a plain one). `onChange` now also receives `{ via: "tab" | "select" }` (the new types `TabChangeDetails` and `TabChangeVia`, exported from `@msqd/lydia/Components/Tabs`, `@msqd/lydia/Components` and `@msqd/lydia`), so a consumer with a `linkComponent` routes the small-screen select only; handlers taking the index alone keep working. The keyboard focus ring of a tab is now visible. `LinkComponentType` moves to `Components/Navigation`, which also exports the new `DefaultLink`; `NavBar` still re-exports the type. ([#151](https://github.com/msqd/lydia/issues/151))
- Overview cards (the aggregate one and each endpoint) read their health from the error rate (healthy under 1%, degraded up to 10%, unhealthy above, or no traffic), with an icon and text. The error rate is printed so that it never contradicts the badge, and data outside the types (NaN, negative or inconsistent counts) never reads healthy. Endpoint cards stack in one column on narrow screens and a long endpoint name wraps. `ERROR_RATE_THRESHOLDS`, `endpointHealth`, `effectiveErrorRate` and the type `EndpointHealth` are exported from `@msqd/lydia/Models` and `@msqd/lydia`. ([#155](https://github.com/msqd/lydia/issues/155))
- `findHeader` now compares header names folding ASCII letters only: a name with the Kelvin sign (U+212A) no longer matches its `k` counterpart, as the two differ on the wire. ([#157](https://github.com/msqd/lydia/issues/157))

### Fixed

- `JsonTreeView` no longer mounts every row of a large array or object at once. ([#137](https://github.com/msqd/lydia/issues/137))
- The "not copied" toast of the transaction detail stays on screen until dismissed, so a long `method url` can be selected and copied by hand. ([#138](https://github.com/msqd/lydia/issues/138))
- `ContentRenderer` strips from the filename of a `Content-Disposition` header, in the file card and in the download name, the bidirectional controls (U+061C, U+200E, U+200F, U+202A to U+202E, U+2066 to U+2069) and three invisible characters (U+200B, U+2060, U+FEFF); other invisible characters (such as U+200D, U+200C, U+00AD or U+2064) stay. A `filename*` that this strip empties falls back to `filename`. The download name is protected for same-origin `blob:` sources (a cross-origin `blob:` URL is not) and for same-origin responses that send no `Content-Disposition` filename: a `Content-Disposition` filename overrides the `download` name, and a browser ignores `download` on a cross-origin link and saves the name your server sends. A `source.url` that is empty or made only of spaces and control characters (up to U+0020) is refused like an unsafe one (a no-break space, U+3000 or U+200B alone is not), and an empty `content` with a `source` shows the source.
  A size of 1 GB or more now reads in GB or TB, where it read "undefined" in place of the unit. You see it in the size of the `ContentRenderer` file card (`source.size`), in the notice of `BodyPreview` ("Showing the first … of …") and in `PerformanceMetrics`; `formatFileSize` itself is internal, not exported from any entry point. ([#153](https://github.com/msqd/lydia/issues/153))
- `NetworkMap` shows the new edges when it is re-rendered with a topology whose connections differ, instead of keeping the first ones. A new `connections` array, even with equal content, resets the local circuit breaker edits: pass a stable (memoized) array to keep them. ([#158](https://github.com/msqd/lydia/issues/158))

## [0.6.1] - 2026-10-25

### Fixed

- The `echarts-for-react` dependency range is now `^3.0.4`, the first version whose peer accepts `echarts` 6, so no install resolves to an older one and fails with `ERESOLVE`. ([#113](https://github.com/msqd/lydia/issues/113))
- A failed copy in the transaction metadata now shows an error toast naming the value to copy by hand, instead of a success toast. ([#114](https://github.com/msqd/lydia/issues/114))
- `JsonTreeView` no longer throws on very deeply nested documents: nodes past level 64 show an inert "…" with a title stating the limit instead of their children. ([#122](https://github.com/msqd/lydia/issues/122))

## [0.6.0] - 2026-10-25

### Breaking

- The public surface is now an explicit list of folder barrels, the root entry and the CSS entries (`styles`, `theme.css`, `components.css`). Single-file subpaths and internal folders are no longer exported: import from the folder barrel or the root, which still re-export the components and types. Internal helpers (such as `Components/Charts/Utils/ReactEChartsCore` and the rest of `Pages/Transactions/Detail/Utils`) have no replacement. `ContentRenderer` and `BodyPreview` are exported from `Pages/Transactions/Detail`, `SummarySection` and `HistorySection` from `Pages/Overview`, `SyntaxHighlighter`, `VirtualizedCodeView`, `BodyNotice` and `PerformanceMetrics` from `Components/Formatter`, `FacetCountsCaption` and `countsCaptionOf` from `Components/Facets`. The default export of `Components/Inputs/Textarea` is removed: import `Textarea` by name. Dropped subpaths: `Components/Badges/Badge`, `Components/Buttons/Button`, `Components/Buttons/ButtonGroup`, `Components/Cards/Card`, `Components/Cards/StatCard`, `Components/Charts/Components`, `Components/Charts/Components/ThinBarChart`, `Components/Charts/Components/WideBarChart`, `Components/Charts/Hooks`, `Components/Charts/Hooks/useChartDimensions`, `Components/Charts/Hooks/useThemeColors`, `Components/Charts/SummaryPerformancesChart`, `Components/Charts/SummaryRateChart`, `Components/Charts/TransactionsChart`, `Components/Charts/Utils`, `Components/Charts/Utils/ChartBarCalculator`, `Components/Charts/Utils/ChartColors`, `Components/Charts/Utils/ChartTooltipFormatter`, `Components/Charts/Utils/escapeTooltipHtml`, `Components/Charts/Utils/ReactEChartsCore`, `Components/Charts/Utils/ThemeColor`, `Components/Charts/Utils/TimeFormatter`, `Components/Colors/Colors`, `Components/DataTable/DataTable`, `Components/DataTable/Paginator`, `Components/DataTable/ProportionBar`, `Components/Dialog/Dialog`, `Components/Dialog/Drawer`, `Components/Dialog/modal.types`, `Components/Facets/FacetCount`, `Components/Facets/FacetCountsCaption`, `Components/Facets/FacetInnerLightButton`, `Components/Facets/FacetLabel`, `Components/Facets/FacetList`, `Components/Facets/FacetListCard`, `Components/Facets/FacetResetLink`, `Components/Facets/Variants/DateRangeFacet`, `Components/Facets/Variants/MultipleChoiceFacet`, `Components/Facets/Variants/nestedValues`, `Components/Facets/Variants/PerformanceFacet`, `Components/Facets/Variants/SingleChoiceFacet`, `Components/Formatter/bodyLimits`, `Components/Formatter/BodyNotice`, `Components/Formatter/CodeFormatter`, `Components/Formatter/HeadersDisplay`, `Components/Formatter/JsonTreeView`, `Components/Formatter/PerformanceMetrics`, `Components/Formatter/SyntaxHighlighter`, `Components/Formatter/syntaxTheme`, `Components/Formatter/useCodeHighlighting`, `Components/Formatter/useVirtualization`, `Components/Formatter/VirtualizedCodeView`, `Components/Inputs/Checkbox/Checkbox`, `Components/Inputs/choiceInput`, `Components/Inputs/DateRangeSelector/DateRangeSelector`, `Components/Inputs/Field/Field`, `Components/Inputs/Field/useField`, `Components/Inputs/Input/Input`, `Components/Inputs/InputAddon/InputAddon`, `Components/Inputs/InputButton/InputButton`, `Components/Inputs/InputIcon/InputIcon`, `Components/Inputs/KeyboardShortcut/KeyboardShortcut`, `Components/Inputs/Radio/Radio`, `Components/Inputs/SearchInput/SearchInput`, `Components/Inputs/Sliders/RangeSlider`, `Components/Inputs/Textarea/Textarea`, `Components/Layouts/DefaultLayout`, `Components/NavBar/Assets/defaultAvatar`, `Components/NavBar/NavBar`, `Components/Tabs/Tabs`, `Components/Toast/Toast`, `Components/Toast/ToastContainer`, `Components/Toast/ToastContext`, `Components/Typography/HeadingLevel`, `Components/Typography/Paragraphs`, `Components/Typography/Section`, `Components/Typography/Titles`, `Components/Utilities/Foldable`, `Components/Utilities/useClickOutside`, `Elements/Http/CacheBadge`, `Elements/Http/CacheIndicator`, `Elements/Http/RequestMethodBadge`, `Elements/Http/ResponseStatusBadge`, `Elements/System/CircuitBreakerStatus`, `Elements/System/EndpointNode`, `Elements/System/EntrypointNode`, `Elements/System/NetworkEdges`, `Elements/System/NetworkMap`, `Elements/System/NetworkNode`, `Elements/System/ProxyNode`, `Elements/Tpdex/TpdexBadge`, `Elements/Transactions/TransactionFiltersCard`, `Elements/Transactions/TransactionsExplorerSidebar`, `Elements/Transactions/TransactionsFiltersSidebar`, `Models/Filters/active`, `Models/Filters/dates`, `Models/Filters/read`, `Models/Filters/types`, `Models/Http/body`, `Models/Http/contentDisposition`, `Models/Http/dataUrl`, `Models/Http/headers`, `Models/Http/percent`, `Models/Http/requestTarget`, `Models/System/types`, `Models/Tpdex`, `Models/Transactions/encoding`, `Models/Transactions/endpoints`, `Models/Transactions/facets`, `Models/Transactions/filtering`, `Models/Transactions/Overview`, `Models/Transactions/types`, `Pages/Alerts/AlertsPage`, `Pages/Explorer/ExplorerPage`, `Pages/Overview/OverviewPage`, `Pages/Overview/Sections/Components/TransactionsHistoryView`, `Pages/Overview/Sections/HistorySection`, `Pages/Overview/Sections/SummarySection`, `Pages/SystemPage/SystemPage`, `Pages/Transactions/Detail/Components/DownloadButton`, `Pages/Transactions/Detail/Components/TransactionMessage`, `Pages/Transactions/Detail/Components/TransactionMetadata`, `Pages/Transactions/Detail/TransactionsDetailPage`, `Pages/Transactions/Detail/Utils`, `Pages/Transactions/Detail/Utils/BodyPreview`, `Pages/Transactions/Detail/Utils/ContentRenderer`, `Pages/Transactions/List/TransactionsListPage`, `Pages/Transactions/List/useClientSideTransactions`. ([#5](https://github.com/msqd/lydia/issues/5))
- The demo application is no longer part of the public API. Removed root exports `NavigationProvider`, `useRouteProps`, `renderRouteComponent`, `useNavigation` and the types `NavigationRoute` and `NavigationState`, and the subpaths `./Config/navigation`, `./Hooks/useNavigation`, `./Components/Navigation`, `./Components/Navigation/NavigationProvider` and `./Pages/Transactions/Filters`: no replacement, wire your own routes. `TransactionsFiltersSidebar` and `TransactionsFiltersSidebarProps` are no longer exported from `./Pages/Transactions`: import them from `@msqd/lydia` or `@msqd/lydia/Elements/Transactions`. The `*.samples` modules are no longer published. ([#8](https://github.com/msqd/lydia/issues/8))
- `useGlobalClickOutside` is removed, and `useClickOutside` now takes an options object: `useClickOutside({ onClickOutside, enabled, ignore })`, with `ignore` an explicit list of refs and selectors. It no longer ignores dialogs, menus and portals by itself, so list the ones your element opens, and it listens only while `enabled`. The `@msqd/lydia/Components/Utilities/useGlobalClickOutside` subpath is gone. `TransactionsListPage` no longer clears its selection on a click outside, and `onTransactionSelect` is never called with `null`. Pass `selectedId` (`null` for none) and clear it where you close the drawer that shows the transaction, from its `onClose`; without `selectedId` the page keeps its own selection, which only another row click changes. ([#9](https://github.com/msqd/lydia/issues/9))
- The date and disabled styles of `Input.css` no longer apply to every `input[type="date"]`, `input:disabled` and `div:has(> input:disabled)` of the host app, and no longer use `!important`: they sit in `@layer components` and target Lydia's own inputs (`Input`, `Checkbox`, `Radio`, `SearchInput`, `RangeSlider`). `Input` and `RangeSlider` no longer import their CSS from TypeScript: import `@msqd/lydia/components.css` or `@msqd/lydia/styles`, or their date and range styles are missing. The fonts moved from `dist/fonts` to `dist/css/fonts`. ([#12](https://github.com/msqd/lydia/issues/12))
- `PerformanceData` loses `highlightingTime` and `formattingTime`, and `PerformanceMetrics` no longer displays timings: they measured the time since mount, not the work done. `tokenStyles` leaves `syntaxTheme`, and `SyntaxHighlighter` drops its `showLineNumbers` prop and renders inline tokens without a wrapper `div` or inline colours: token colours come from `prism.css` alone, which now carries the GitHub light palette `tokenStyles` used and no longer styles `language-*` wrappers. `useCodeHighlighting(content, language)` returns `{ formattedContent, lines, highlightLine }` instead of `{ formattedContent, highlightedAST, isHighlighted }` and takes no options, and `VirtualizedCodeView` takes `lines` and `highlightLine` instead of `content` and `highlightedAST`. `useVirtualization` no longer returns `containerRef`. ([#13](https://github.com/msqd/lydia/issues/13))
- `ContentRendererProps.content` and `DownloadButtonProps.data` are typed `HttpBody` (`string | Record<string, unknown> | unknown[]`, exported from `Models/Http/body`) instead of `any`, so a number or boolean no longer compiles. `DownloadButton`'s `mimeType` no longer defaults to `application/octet-stream`: the data URL's own type is used, else `text/plain` for text and `application/json` for parsed documents. `DownloadButton` is now wrapped in a `div`. ([#29](https://github.com/msqd/lydia/issues/29))
- `NavBar` draws only what it is given. `navigation` and `userNavigation` default to `[]` (no demo links, no "Your Profile / Settings / Sign out" menu), `logo` defaults to nothing and `brand` to the text "lydia". `DefaultLogo` and the demo logotype component are removed, and a string `logo` is no longer accepted: pass a `ReactNode`. Pass `navigation`, `userNavigation`, `logo` and `brand` to keep a branded bar. `TransactionsDetailPage` loses `isDrawer`, `onBack`, its built-in `DefaultLayout` and its "Transaction details" title: it renders its sections only, so wrap it in `DefaultLayout` (and its `title`) when it is a page. Drop both props. ([#30](https://github.com/msqd/lydia/issues/30))
- Domain types are closed and `Models` imports nothing from `Components`. `Transaction` and `DetailedTransaction` lose their index signature, so `transaction.anyField` no longer compiles: a consumer that indexes them extends the type (`interface MyRow extends Transaction { extra: string }`) or reads through a cast. `DataTable` takes `TRow extends object` and `types: Record<string, Column<TRow, unknown>>`, and `Column.format` is a method, so a `Column<TRow, number>` still fits. `HttpMessage.body` is `HttpBody` instead of `any`. `BooleanFlagsFilter` and the `"booleanflags"` facet type are removed. `FilterChangeHandler` defaults to `FilterValue` instead of `any`; `Models/Filters` exports `readArray`, `readRange`, `readDates` and `readSingle`, which return a validated value or an empty one, to read a filter value instead of casting it. `FacetOption` lives in `Models/Filters` and `BadgeColor` is no longer imported by `Models/System`, whose status colors are typed `StatusTone`; the old `Components` export paths remain. `SyntaxHighlighter`'s `ast`, `VirtualizedCodeView`'s `highlightedAST` and `useCodeHighlighting`'s result are typed from refractor's tree (`SyntaxTree`) instead of `any`. ([#32](https://github.com/msqd/lydia/issues/32))
- Dead exports removed, no replacement: the types `ClientType`, `TransactionFilters`, `FilterFacetConfig` and `FilterUrlParams`, the function `getStatusColor`, and `updateFilter` from `useFacetState` (use `handleFilterChange`). Default exports are gone: import `SummaryPerformancesChart`, `SummaryRateChart`, `TransactionsChart`, `CodeFormatter`, `JsonTreeView`, `ToastContainer`, `ExplorerPage` and `OverviewPage` by name. `OverviewPageComponent` is removed in favour of `OverviewPage`. The `Cards` namespace is removed: import `Card` and `StatCard` by name. The model type `CircuitBreakerStatus` is renamed `CircuitBreakerState`, so it no longer clashes with the component of the same name. ([#33](https://github.com/msqd/lydia/issues/33))
- Consumers must install the peers `@headlessui/react` and `echarts` themselves (they no longer come with the package), and the `@msqd/lydia/Pages/Transactions/TransactionFiltersCard` subpath is removed: import `TransactionFiltersCard` from `@msqd/lydia/Elements/Transactions` or the package root. ([#34](https://github.com/msqd/lydia/issues/34))
- `TransactionsListPage` no longer keeps favourite state and renders no star column by default. Pass `favorites` (a `ReadonlySet` of transaction ids) and `onFavoriteChange(id, favorite)` to show the column and own the state. ([#37](https://github.com/msqd/lydia/issues/37))
- `useScrollLock` and the `@msqd/lydia/Components/Utilities/useScrollLock` subpath are removed: `Dialog` and `Drawer` rely on Headless UI's own scroll lock, which leaves the page where it was on close. ([#38](https://github.com/msqd/lydia/issues/38))
- `TransactionsExplorerSidebar` reports a structured `Selection` (`{ type, apiName, segments }`) through `onSelect` instead of a path string and a type string, and its `selectedPath` prop becomes `selected?: Selection | null`. `TreeNode` gains `apiName` and `segments`. `Selection`, `apiOf`, `segmentsOf` and `isUnder` are exported to build and filter on the same endpoint model. ([#39](https://github.com/msqd/lydia/issues/39))
- `Paginator` controls are now `<button type="button">` instead of links, so consumer tests that query the `link` role break. Previous is disabled on the first page, next on the last, and every control is disabled without `setPage`. `pages` defaults to 1 instead of 50. ([#42](https://github.com/msqd/lydia/issues/42))
- `Checkbox` without an `id` prop no longer uses its `name` as the input `id`; it generates a unique one, so checkboxes sharing a `name` no longer share an `id`. Pass `id`, or query by role and name, instead of selecting `#<name>`. ([#51](https://github.com/msqd/lydia/issues/51))
- Rendering `Colors` outside a `ToastProvider` no longer throws, and it no longer converts colours by sniffing `process`: `oklch()` values convert without a canvas. `Colors` no longer copies nor toasts by itself; pass `onCopy`, called with the swatch's hex on click. ([#52](https://github.com/msqd/lydia/issues/52))
- `SummarySection` and `OverviewPage` no longer link to `/transactions` by default, nor print "24h" in the pane titles and average labels. Pass `summary.links` (`{ performance?, transactions?, errors? }`, one target per "details" link; a pane without target renders none), `summary.linkComponent` (a `LinkComponentType`, to go through your router) and `summary.windowLabel` (e.g. `"24h"`, shown as the titles' "(24h)" suffix and the "24h average" label) to get them back. ([#54](https://github.com/msqd/lydia/issues/54))
- `Button` now renders `type="button"` unless a `type` prop is passed, so it no longer submits a surrounding `<form>` by default. A consumer relying on a bare `<Button>` to submit must pass `type="submit"`. ([#61](https://github.com/msqd/lydia/issues/61))
- The package is renamed `@msqd/lydia`, published on npm. Every `lydia/...` import becomes `@msqd/lydia/...`, and `lydia/styles` becomes `@msqd/lydia/styles`. The package ships `dist` only, no `src`.

    Consumers that read Lydia's sources must switch:

    - `src/main.css` and the component CSS (`Input.css`, `RangeSliderStyles.css`, `prism.css`) become `@msqd/lydia/theme.css` and `@msqd/lydia/components.css`.
    - Tailwind `@source` points at the package `dist`.
    - Fonts move from `public/fonts` to `dist/fonts`.
- `toEchartsColor` returns `string | undefined`: a colour it cannot convert (malformed `oklch()`, `color-mix()`, `lab()`, `lch()`, `oklab()`, `color()`) is now `undefined` instead of being passed through or producing `NaN`.

### Added

- The README and the integration guide gain a Security section: captured fields are untrusted, the three `ChartTooltipFormatter` methods return HTML, the image and PDF previews need `img-src data:` and `frame-src data:` (plus `font-src data:` for `styles`), and masking credentials in headers and copied URLs is the consumer's job. ([#24](https://github.com/msqd/lydia/issues/24))
- Declarations import each other by relative `.js` paths, so types no longer depend on the `exports` map and consumers on `moduleResolution: "nodenext"` are supported. ([#31](https://github.com/msqd/lydia/issues/31))
- `@msqd/lydia` re-exports every public Component, Element (HTTP and TPDEX badges included), Page and Model, so `import { ... } from "@msqd/lydia"` reaches all of them. Every exported component has a named `<Name>Props` type: `BadgeProps`, `ButtonGroupProps`, `DataTableProps`, `ExplorerPageProps`, `SystemPageProps`, `InputProps`, `CodeFormatterProps`, `JsonTreeViewProps`, `HeadersDisplayProps`, `ToastProviderProps`, `DialogTitleProps`, `DialogDescriptionProps`, `DrawerTitleProps`, `DrawerDescriptionProps`, `DefaultBrandProps`, `HeadingLevelProps`, `SectionProps`, the chart props and the Props of the System and Http Elements. ([#33](https://github.com/msqd/lydia/issues/33))
- Every JS entry of `exports` has a `default` condition after `types` and `import`, and `package.json` gains a `description`, `keywords`, an `author` and `engines.node` `>=24`. ([#56](https://github.com/msqd/lydia/issues/56))
- Integration guide (`docs/integration.md`) for applications consuming `@msqd/lydia`: install, the two CSS options, fonts, theme overrides, local development against a clone with one React, and known pitfalls. Replaces `CSS_USAGE.md`.
- Lydia is published to npm as `@msqd/lydia`. 0.6.0 is published by hand from the CI-built tarball, without provenance; later versions are published from CI when a `v*` tag is pushed, with no stored token and with provenance attestation.
- `--color-chart-out-of-range` theme token, used for out-of-range values of the performance chart instead of a hex literal.
- `@msqd/lydia/theme.css` (fonts and tokens, no Tailwind import) and `@msqd/lydia/components.css`, for a consumer's own Tailwind CSS 4 build. Point `@source` at `@msqd/lydia/dist` so Tailwind scans lydia's classes. `@msqd/lydia/styles` stays precompiled.

### Changed

- Charts register only the ECharts components they draw, so bundles no longer carry the unused title and dataset components. ([#34](https://github.com/msqd/lydia/issues/34))
- Changelog entries are towncrier fragments in `changelog.d/<issue>.<type>.md`, one per PR, instead of edits to `CHANGELOG.md`. `pnpm changelog` writes them into the release section.
- Harden npm publishing: the publish job (OIDC, `npm` environment) only publishes a tarball packed by a job without `id-token`, tags must sit on `main`, manual runs always dry-run, npm is pinned, workflows default to read-only permissions, and `prepublishOnly` builds.
- Harden the workflows: every action is pinned to a commit SHA, the Storybook deploy runs in its own job holding `pages: write` and `id-token: write` while the build gets read-only access, Pages deploys queue instead of running in parallel, and the publish job checks the tarball sha256 and package name before `npm publish`.
- Relicensed under the Mozilla Public License 2.0; `LICENSE` now holds only the MPL text (the Lato font keeps its OFL in `public/fonts/OFL.txt` in the repository, `dist/fonts/OFL.txt` in the package), and `package.json` declares `MPL-2.0`.
- The range slider's styles are plain CSS instead of `@apply`, and component CSS no longer carries a copy of Tailwind. `dist` no longer holds test declarations.
- Transactions pane of the overview summary now draws with the `--color-chart-transactions` theme token instead of a hex literal.

### Fixed

- The "reset" button of `FacetListCard` and the "reset all" link of `TransactionsFiltersSidebar` are hidden when the only bounds set are empty, such as an empty date range. ([#7](https://github.com/msqd/lydia/issues/7))
- `@msqd/lydia/theme.css`, `components.css` and `styles` work without workarounds: the Lato fonts load from the package by relative URL (nothing to copy to `public/fonts`), `components.css` makes Tailwind scan Lydia's components (no `@source` in the app), and the declarations carry no CSS import. ([#12](https://github.com/msqd/lydia/issues/12))
- `CodeFormatter` highlights bodies of any length, drawing and highlighting only the lines in view, instead of showing plain text above 50 lines. A body is split into lines once, scrolling is handled by a single subscription, `ContentRenderer` serializes a JSON body once, and `showLineNumbers` numbers every line, highlighted or not. ([#13](https://github.com/msqd/lydia/issues/13))
- Chart tooltips HTML-escape every name and value they interpolate, so a captured request path used as a tooltip name no longer injects markup. `TransactionsListPage` and `TransactionMetadata` no longer throw on a request target that is not a valid URL, such as `//[x`, and show the path and query as captured instead of the parser-normalised form. `splitRequestTarget` is exported from `@msqd/lydia/Models`. ([#28](https://github.com/msqd/lydia/issues/28))
- `ContentRenderer` no longer crashes on a binary body that arrives as a parsed object, shows "Empty body" for an empty one, and previews a PDF only for the exact `application/pdf` media type and a `data:application/pdf` URL, in a frame that sends no referrer. The `Content-Disposition` filename is parsed in linear time and now handles `filename*` (RFC 5987) and escaped quotes; control characters and path separators are stripped. `DownloadButton` decodes any data URL (base64 or percent-encoded, commas in the payload), keeps its media type, releases the object URL after a delay, and shows a failure as an alert under the button instead of throwing. ([#29](https://github.com/msqd/lydia/issues/29))
- `NavBar` user menu items, desktop and mobile, now go through `linkComponent` and receive their `onClick`, so a `Sign out` item runs its handler and a router link no longer reloads the page. `NavigationItem.onClick` is typed as a mouse event handler, and `linkComponent` is typed by the new exported `LinkComponentType`. ([#30](https://github.com/msqd/lydia/issues/30))
- `DataTable` keys rows by `rowKey` (default `id`), so a stateful cell stays with its row across pages, sorts and filters instead of its position. The transaction date filter and `DateRangeSelector`'s `disablePastDates` / `disableFutureDates` use local calendar days in every time zone, and an invalid date is no bound. New `parseLocalDay` and `localToday` helpers in `Models/Filters`. ([#37](https://github.com/msqd/lydia/issues/37))
- `Tabs` changes panel from its small-screen dropdown when uncontrolled, and the dropdown is no longer inside a `tablist`. Closing a `Drawer` or `Dialog` returns the page to where the user was, including a `Dialog` opened over a `Drawer`. `Dialog`, `Drawer` and `Foldable` use the Headless UI v2 named parts and transition props. ([#38](https://github.com/msqd/lydia/issues/38))
- The explorer tree counts and lists the right transactions: transactions without an `apiName` appear under the `unknown-api` node with their count, a query string or host no longer becomes a tree node, and `/api/user` no longer counts `/api/users/…`. `TransactionsExplorerSidebar` expands and collapses on its own when `expandedNodes` is not given, and `onToggleExpand` alone reports the changes. ([#39](https://github.com/msqd/lydia/issues/39))
- Form fields generate their own ids: `Input` and `Textarea` link their label, help text, corner hint and error without any id passed, joining every description (and the consumer's own `aria-describedby`) in `aria-describedby` and marking themselves invalid for `variant="error"` or an error message; two `SearchInput`s no longer share `id="search"`; `DateRangeSelector` always shows and announces its start-after-end error, with or without a label, and groups its two inputs under that label. ([#41](https://github.com/msqd/lydia/issues/41))
- `Paginator` summary reads "Showing 0 to 0 of 0 results" for an empty list and clamps the last figure to `total`, and its controls no longer jump to the top of the page. ([#42](https://github.com/msqd/lydia/issues/42))
- `Radio` no longer throws when its `id` prop is passed or cleared after the first render. `Checkbox` labels its own input on first render and keeps `indeterminate` and the container click when given a `ref`, object or callback. ([#51](https://github.com/msqd/lydia/issues/51))
- The detail drawer shows the tags of the selected transaction instead of those of the first one opened. ([#55](https://github.com/msqd/lydia/issues/55))
- A minified or very large body no longer freezes the transaction detail drawer: bodies over 100 KB are shown as plain text, JSON over 2 MB is not reformatted, and a body over 2 MB opens collapsed on a 64 KB preview with "Show all" and a download. Highlighting is painted after the drawer opens. ([#57](https://github.com/msqd/lydia/issues/57))
- `DataTable` renders `0` and `false` as text and a plain object as its JSON, drawing "-" only for `undefined`, `null` and `""`; a column missing from `types` is skipped with a `console.error` instead of throwing. ([#62](https://github.com/msqd/lydia/issues/62))
- `PerformanceFacet` shows its reset link whenever the `tpdex` filter has a `min` or `max`, `0` included, and draws a threshold between two marks on the next mark at or below it. A `max` that sat between marks, such as `96`, no longer drew the left thumb at the track start. ([#63](https://github.com/msqd/lydia/issues/63))
- AlertsPage renders no stray "0" for an alert without transactions, starts each alert's transactions list with no search, filter or page carried over, and its drawer description counts the transactions it lists. ([#64](https://github.com/msqd/lydia/issues/64))
- A body nested thousands of levels deep shows a notice in the transaction detail instead of unmounting the page. ([#111](https://github.com/msqd/lydia/issues/111))
- The explorer sidebar builds its API tree in time linear in the number of path segments, instead of seconds for thousands of ID-bearing paths. ([#112](https://github.com/msqd/lydia/issues/112))
- Rendering and filtering the explorer sidebar no longer fail on a request path of thousands of segments: segments past the 64th fold into one leaf. ([#120](https://github.com/msqd/lydia/issues/120))
- Charts render under Node ESM and vitest: the CommonJS `echarts-for-react` default import is unwrapped. Declarations no longer import `.css` files, so a consumer on `skipLibCheck: false` without `vite/client` types compiles. The README `ResponseStatusBadge` example uses `statusCode`, and the consumer check type-checks the README examples.
- The PrismJS theme carries its MIT notice, kept in `@msqd/lydia/styles`. CSS imports survive bundler tree shaking (`sideEffects`), `@msqd/lydia/package.json` is exported, and the integration guide, fonts README and ADR 3 match the package.
- The packed library no longer imports build-machine absolute paths (`date-fns`, `refractor`) nor the extensionless `echarts-for-react/lib/core`: every dependency and its subpaths stays an external import, and `@msqd/lydia` and `@msqd/lydia/Components/Charts` load under Node ESM and vitest. The consumer check now imports every JS export under Node and renders the root and a chart under vitest + jsdom.
- `toEchartsColor` converts `oklch()` strictly: hue in `turn`, `rad` and `grad` is converted, lightness, chroma and alpha are clamped, and an unparseable value, `color-mix()`, `lab()`, `lch()`, `oklab()` or `color()` gives `undefined` (ECharts palette) instead of `NaN`. The theme observer re-resolves chart colours only when a stylesheet or a theme attribute changes, not on any `<head>` mutation.
- `toEchartsColor` rejects a long malformed `oklch()` number in linear time instead of stalling for seconds.


## 0.4.0 - 2026-10-15

### Breaking

- **`TpdexRating.color` (hex) is now `token`**, the name of a theme token (`--color-tpdex-a`). A consumer that reads
  `rating.color` resolves the token (`resolveThemeColor(rating.token)`); one that builds its own `TpdexRating` writes
  `token` instead of `color`. `className` is now `bg-tpdex-*` instead of a Tailwind palette class (`bg-green-500`), so
  a test that matches the old class must match the new one.
- **Bar series `color` may be `undefined`.** `createThinBarSeries` and `createWideBarSeries` return series whose
  `color` is typed `string | undefined`, no longer `string`. A consumer assigning `createThinBarSeries(...)[0].color`
  (or the wide one) to a `string` must handle `undefined`.
- **`lydia/styles` no longer ships some palette utilities.** `.bg-teal-400`, `.bg-emerald-400`, `.bg-lime-500`,
  `.bg-yellow-500`, `.bg-amber-500`, `.bg-orange-500`, `.bg-red-500` and `.bg-red-700` are gone, with
  `--color-teal-400`, `--color-emerald-400`, `--color-lime-500`, `--color-amber-500` and `--color-orange-500`. A
  consumer using them must generate them from its own Tailwind scan.

### Added

- Theme tokens `--color-tpdex-*` (one per rating) and `--color-chart-transactions`, `--color-chart-rest` and
  `--color-chart-label`. Retheme them to move badges and charts together.
- `resolveThemeColor`, `resolveThemeColors` and `toEchartsColor` (`Components/Charts/Utils`) read a theme token from
  the computed style and convert `oklch()` to `rgb()`, which ECharts parses. `useThemeColor` and `useThemeColors`
  (`Components/Charts/Hooks`) do it during render and again when the theme changes.
- `MultipleChoiceFacet` and `SingleChoiceFacet` say what their counts are counts of: a caption under the heading,
  "Counts cover all transactions", which also describes the option group for a screen reader. Counts do not narrow
  as other facets are filtered. Pass `countsCaption` to reword it, or `""` to drop it. A facet whose options have no
  count shows no caption. `DEFAULT_COUNTS_CAPTION` is exported.

### Changed

- Chart colours follow theme tokens instead of hex. `TransactionsChart` bars use the danger and success tokens (they
  were `#e6adad` and `#b9e6ad`), the TPDEX line uses the `--color-tpdex-*` tokens, and a theme change reaches charts on
  screen without a remount.
- `SummaryRateChart` `color` accepts a theme token (`--color-danger-200`) as well as a CSS colour. The Errors pane
  uses `--color-danger-200`, the colour of its ring.
- The theme is declared `@theme static`, so every token is in the stylesheet whether or not a class uses it. Charts
  read tokens at runtime and would otherwise find them dropped.
- `createWideBarSeries` and `createThinBarSeries` take an optional `colors`.

### Fixed

- `MultipleChoiceFacet`: an exclusion of a code the options do not list belongs to one class or none
  ([ADR 0002](docs/adr/0002-nested-facet-values.md)). `["4", "-4xx"]` no longer reads as "4xx except 4xx", and a
  code under two class names (`api`, `api2`) is no longer written twice.
- `MultipleChoiceFacet`: including an unlisted code again no longer clears its class. `["4", "-404", "-499"]` gives
  `["4", "-404"]`, not no filter, when 404 is the only listed code.
- A status class written `"4XX"` (any case) is read as `"4"` and written back as `"4"`, like `"4xx"`. It was logged as
  unknown and ignored while the facet still showed the filter active.
- The overview errors link filters on `status=5&status=failure`. It passed `5xx` and `ERR`, and `ERR` is not a status
  token.
- `MultipleChoiceFacet` unfolds a class holding a selection when its `options` arrive after mount. A fold the user
  chose is kept when options update.

## 0.3.0 - 2026-10-15

### Breaking

- **Status filter values follow [ADR 0002](docs/adr/0002-nested-facet-values.md).** The status facet and
  `statusGroupsOf` emit tokens, no longer `"4xx"`: a class `"4"`, a code `"404"`, an exclusion `"-404"` (every code
  of the class but 404), and `"failure"`.
  - `"4xx"` passed in `filters.status` is read as `"4"`. An unknown value is logged with `console.error` and
    ignored.
  - A consumer that forwards `filters.status` to a backend or a URL must map the tokens: `"4xx"` becomes `"4"`, and
    `"404"` and `"-404"` are new. Filters saved with `"4xx"` still filter.
  - The class label is "4xx" and its description "Client Error", shown as a tooltip. The label was "4xx Client Error".
- **`statusGroupOrder` is now `statusClassOrder`** (`lydia/Models/Transactions/encoding`). Its values are `"1"` to
  `"5"` instead of `"1xx"` to `"5xx"`, and `"failure"` is no longer in it. Rename the import and the values you
  compare against.
- **`MultipleChoiceFacet` checkbox `id` and `name` are generated.** They were `${name}-${value}` (`method-GET`). This
  affects every facet, not only status. A test that selects `#method-GET` or `input[name="method-GET"]` must query by
  role and accessible name instead.

### Added

- Nested facet values. A `MultipleChoiceFacet` option takes `under`, the codes that hang beneath it
  (`FacetOption`, exported from `Components/Facets`).
  - A class is ticked whole, partly (indeterminate, some codes) or whole but some codes, shown as "except".
  - Classes start folded unless the filter holds a selection for them; the user owns the fold after that.
  - `deriveTransactionFacets` nests each status code under its class.
  - Helpers live in `Components/Facets/Variants/nestedValues`.
- `FilterMeta.description`: what the label stands for. Shown as a tooltip and read as the checkbox's description.
- Paginator `labelledBy`: ids of the elements whose text leads the landmark's name.
- Checkbox `indeterminate`.
- `statusClassOf`, `canonicalStatusToken` and `parseStatusSelection` (`Models/Transactions/encoding`).

### Fixed

- TransactionsListPage: a page named with `aria-label` or `aria-labelledby` leads its paginators' names ("Errors,
  pagination above the list"), so two pages in a document no longer repeat the same landmarks. An unnamed page keeps
  its names.
- RangeSlider: `defaultValue` type-checks. The `defaultValue` inherited from `div` made it unusable.
- Nested facet values:
  - After "include again" on an except chip, focus moves to the next chip or to the class checkbox, never lost.
  - An exclusion of a code the facet does not list shows in the except line and can be removed.

## 0.2.0 - 2026-10-14

### Breaking

- `TransactionsListPage`: the filters sidebar no longer remembers its open state in `localStorage`. It starts closed; pass `filtersOpen` and `onFiltersOpenChange` together to control it and persist it yourself (`filtersOpen` alone does not compile; `onFiltersOpenChange` alone only reports changes). The `use-state-persist` dependency is dropped.
- `TransactionsListPageProps` is now a type alias over a union, no longer an interface.
  - `interface X extends TransactionsListPageProps` fails (TS2312): declare `type X = TransactionsListPageProps & { … }`.
  - `Omit<TransactionsListPageProps, K>` collapses the union and no longer fits the page: use a distributive omit,
    `type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never`.

### Changed

- CI runs the Storybook story tests.

### Fixed

- RangeSlider shows keyboard focus on the drawn thumb.

## 0.1.0 - 2026-10-12

First release.

### Breaking

- **MultipleChoiceFacet narrows instead of excluding**
  ([ADR 0001](docs/adr/0001-facets-narrow.md)).
  - Nothing chosen is nothing ticked, and no filter.
  - A tick adds that value to the filter. HARP's inversion is gone.
  - Values are reported in the facet's order, not in click order.
  - Ticking every box keeps every value; it no longer collapses to "no filter".
  - A facet with a single option is enabled.
  - "only" shows while another value is chosen; with nothing chosen it would equal a tick.
  - `Filters` keeps its shape. A list saved under the old behaviour still filters as before, but leaves out
    values that appeared since.
- **Accessible names changed.** Update any test that queries them.
  - NavBar: the home link is named by its brand text, no longer "Go to homepage". The logo is decorative.
  - SearchInput: the button is "Search with Enter".
  - Colors: each cell holds a button, named by its hex, then what it copies.
  - Paginator: the landmark is named by the new `label` prop, "Pagination" by default.
- **Foldable.** The heading and `titleAction` now sit outside the disclosure button: the button is inside the
  heading, the action beside it. The action needs no `stopPropagation`. The default heading level follows the
  section (see `HeadingLevel`) and falls back to h5, instead of always h5.
- **Visible colour changes** for 4.5:1 contrast.
  - TpdexBadge: dark labels on the light fills; only G keeps white.
  - Secondary greys: keyboard hints, line numbers and the filters toggle go from gray-400 to gray-500; explorer
    counts go to gray-600.
  - Status colours as text: StatCard trends use the -700 step of the success and danger tokens; JsonTreeView
    strings go green-700.
  - The favourite star outline goes from gray-300 to gray-500.

### Added

- `HeadingLevel`, `Subheading` and `useSubheadingLevel` (`Components/Typography`). A section says which level heads
  it, and the headings inside go one below.
- DefaultLayout: `title` (the page's one h1, in a header band) and `toolbar` (wraps at narrow widths).
- DataTable columns: `labelHidden` keeps the label as the header's name with no text drawn; `rowHeader` draws the
  cell as `<th scope="row">`.
- Paginator `label`.
- RangeSlider `label`, naming its two thumbs "<label>, minimum" and "<label>, maximum" ("Minimum" and
  "Maximum" without it). PerformanceFacet passes its title.
- `getTpdexTextClassName`, and an optional `textClassName` on a Tpdex rating. Omitted, the label is dark.

### Changed

- The facet count is a fixed column, wide enough for seven digits, and "only" follows the name.
- The build rewrites `package.json` only when its exports change, so a repository vendoring lydia as a
  submodule no longer sees a stale stat.
- CodeFormatter skips syntax highlighting for a body drawn as plain text: a virtualized view over 50 lines, and
  the unvirtualized view. A 10 MB body renders in a fraction of the time.
- Storybook runs axe over every story and fails on a violation.

### Fixed

- Keyboard and screen reader access:
  - The favourite star in TransactionsListPage is a toggle button named by its transaction, with `aria-pressed`.
  - CodeFormatter's scrollable body is a named group in the tab order.
  - "only" in MultipleChoiceFacet is a button beside the checkbox, not inside its label, and is visible on
    focus.
  - Focus stays on the value's checkbox when "only" narrows to it.
  - TransactionsExplorerSidebar tree toggles are named and say whether they are open.
  - CacheIndicator is an image named by its status.
  - The transactions list's star column header is named "Favourite".
  - The two paginators of TransactionsListPage are named apart, so a screen reader no longer lists one landmark twice.
- Headings nest without skipping a level in facet cards, the filters sidebar, the transaction detail page and the
  system map.

[0.6.0]: https://github.com/msqd/lydia/releases/tag/v0.6.0
[0.6.1]: https://github.com/msqd/lydia/releases/tag/v0.6.1
[0.7.0]: https://github.com/msqd/lydia/releases/tag/v0.7.0
[0.8.0]: https://github.com/msqd/lydia/releases/tag/v0.8.0
[0.9.0]: https://github.com/msqd/lydia/releases/tag/v0.9.0
[0.10.0]: https://github.com/msqd/lydia/releases/tag/v0.10.0
[0.11.0]: https://github.com/msqd/lydia/releases/tag/v0.11.0
[0.12.0]: https://github.com/msqd/lydia/releases/tag/v0.12.0
[0.13.0]: https://github.com/msqd/lydia/releases/tag/v0.13.0
