# Integrating `@msqd/lydia`

How to consume Lydia from npm in an application, and how to develop against a local clone. Follow it top
to bottom and you get a styled component on screen. The decisions behind it are in
[ADR 3](adr/0003-npm-distribution.md).

## Requirements

| Need | Version | Notes |
| --- | --- | --- |
| `react`, `react-dom` | `^19.1.0` | Peer dependencies. React 18 is not supported: upgrade first. |
| `@headlessui/react` | `^2.2.4` | Peer dependency. One copy shared with your own dialogs, so focus and portals agree. |
| `echarts` | `^6.1.0` | Peer dependency. One copy, not a second ~100 KB gzipped. |
| Node, `pnpm` | current LTS | Lydia is documented with `pnpm`. |
| Tailwind CSS | `^4.1` | Only for option A. Tailwind 3 is not supported. The precompiled path needs no Tailwind. |
| TypeScript | `moduleResolution: "bundler"` or `"nodenext"` | The `.d.ts` files import each other by relative `.js` specifiers, so both resolve them. |
| A bundler | Vite 8 | Only the latest Vite major is supported. The first releases that accept Vite 8 are `@tailwindcss/vite` 4.2.2, `@vitejs/plugin-react` 5.2.0, `vitest` 4.1.0 and `@storybook/react-vite` 10.2.19: take these or later. Examples use Vite and `@tailwindcss/vite`. Any bundler that handles CSS imports works. |

## 1. Install

```bash
pnpm add @msqd/lydia @headlessui/react echarts
```

A new `react-ts` Vite app already ships React: check that `react` and `react-dom` are `^19.1.0` or newer in
your `package.json`, and upgrade them if not (`pnpm add react@^19.1.0 react-dom@^19.1.0`).

Everything else Lydia needs at runtime (`tailwind-merge`, ...) comes with the package.

## 2. Load the styles

Pick one of two ways. Do not mix them: both carry Tailwind.

### Option A: your own Tailwind 4 build (recommended)

Lydia's tokens and component CSS join your single Tailwind, so you can use Lydia's theme tokens in your own
classes.

```bash
pnpm add -D tailwindcss @tailwindcss/vite
```

```ts
// vite.config.ts
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { dedupe: ["react", "react-dom", "@headlessui/react", "echarts", "zrender"] },
});
```

Replace the contents of `src/index.css` with:

```css
/* src/index.css */
@import "tailwindcss";
@import "@msqd/lydia/theme.css";
@import "@msqd/lydia/components.css";
```

```ts
// src/main.tsx
import "./index.css";
```

- `theme.css` holds the fonts and the theme tokens (`@theme static`). It does not import Tailwind.
- `components.css` is plain CSS for the few components that need it (date input, range slider, network map
  scrollbar, syntax highlighting), written on the theme variables.
- `components.css` also tells Tailwind to scan Lydia's compiled components for class names (an `@source`
  relative to the file itself), so you write no `@source` and no path to `node_modules`, in a monorepo too.
- The fonts are loaded from the package by relative URLs: your bundler emits them with your assets.

### Option B: precompiled stylesheet

No Tailwind in your build. Lydia ships its own compiled Tailwind, theme, component CSS and fonts.

```ts
// src/main.tsx
import "@msqd/lydia/styles";
```

or `@import "@msqd/lydia/styles";` at the top of your CSS. The stylesheet only contains the classes Lydia
itself uses: your own Tailwind classes are not generated. Use option A if you want Tailwind in your own code.

## 3. Fonts

Nothing to do: both options load Lato from the package. Option A resolves the relative `url()` of
`theme.css` through your bundler, which emits the files with your assets; Option B embeds them in the
stylesheet. The licence (SIL OFL) ships in `node_modules/@msqd/lydia/dist/css/fonts/OFL.txt`.

To serve the same family from elsewhere (a CDN, your own file), declare `@font-face` after Lydia's CSS:

```css
@font-face {
  font-family: "Lato";
  src: url("https://cdn.example.com/lato/Lato-Regular.woff2") format("woff2");
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}
```

Repeat for weight 700 and the italics. To use another family altogether, redefine `--font-sans`.

## 4. Render a component

```tsx
import { Badge } from "@msqd/lydia/Components/Badges";

export function App() {
  return <Badge color="success">Healthy</Badge>;
}
```

You can import from the root (`@msqd/lydia`) or a folder (`@msqd/lydia/Components/Buttons`, `@msqd/lydia/Components/Inputs/Input`).
There is no subpath for a single file. Props and variants are documented in
[Storybook](https://msqd.github.io/lydia/), for the latest release ([`/next/`](https://msqd.github.io/lydia/next/) for
unreleased `main`); declarations ship with the package.

`test/consumer/` in the repository is a complete, minimal app doing exactly this. CI builds it from the
packed tarball on every change, so its files are known to work.

## 5. Override the theme

Lydia styles read CSS variables, so retheme by redefining them after Lydia's CSS.

Option A, with Tailwind:

```css
@import "tailwindcss";
@import "@msqd/lydia/theme.css";
@import "@msqd/lydia/components.css";

@theme {
  --color-primary-500: #0f766e;
  --font-sans: "Inter", ui-sans-serif, system-ui, sans-serif;
}
```

Option B, precompiled:

```css
@import "@msqd/lydia/styles";

:root {
  --color-primary-500: #0f766e;
}
```

Tokens you will want:

| Token | Use |
| --- | --- |
| `--color-primary-50` to `-900` | Brand colour: buttons, focus rings, links. |
| `--color-success-*`, `--color-warning-*`, `--color-danger-*` | Status badges, alerts, toasts. |
| `--color-info-*` | Info toasts and alerts, `PerformanceMetrics`, the `RateBadge` ring of the overview summary, the explorer sidebar. Not tied to `--color-blue-*`: override it to re-theme them. |
| `--color-tpdex-*` | One per TPDEX rating. |
| `--color-chart-transactions`, `--color-chart-rest`, `--color-chart-label`, `--color-chart-incomplete` | Charts. |
| `--font-sans` | Text font. |

The full list is in `src/theme.css`.

## 6. Give Lydia your data

Lydia reads your data under its own field names: a function of yours maps your backend's, and your type check
verifies the result. All the types below come from `@msqd/lydia/Models`.

### Which type

| You have | Type | Where it goes |
| --- | --- | --- |
| A list of requests | `Transaction[]` | `transactions` of `TransactionsListPage`, `ExplorerPage` and `AlertsPage` |
| One request with its headers and bodies | `DetailedTransaction` | `transaction` of `TransactionsDetailPage`, `selectedTransaction` of `ExplorerPage` |
| Counts per time bucket | `OverviewTransaction[]` | `data` of `TransactionsChart`, `history.transactions.transactions` of `OverviewPage` |

`request` and `response` of a `DetailedTransaction` are each an `HttpMessage`, whose `headers` are `HttpHeader[]`.

`TransactionsDetailPage`, and `ExplorerPage` with a `selectedTransaction`, need a `ToastProvider` above them: the
button that copies the request reports through it. So do the `TransactionDetail` and `TransactionMetadata` Elements
(`@msqd/lydia/Elements/Transactions`). Without it, rendering throws `useToast must be used within a ToastProvider`,
and with no error boundary the page stays empty. Put it once, around your application:

```tsx
// src/main.tsx
import { ToastProvider } from "@msqd/lydia/Components/Toast";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
// and your stylesheet import of step 2

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ToastProvider>
      <App />
    </ToastProvider>
  </StrictMode>,
);
```

### Map and check

Here the API says `method`, `state`, `status_code` and `duration_ms`:

```ts
// toTransaction.ts
import type { Conforms, Transaction } from "@msqd/lydia/Models";

/** A transaction as your API sends it. */
export interface ApiTransaction {
  id: string;
  url: string;
  timestamp: string;
  method: string;
  state: "ok" | "error" | "running";
  status_code: number | null;
  duration_ms: number | null;
}

const statuses = { ok: "Successful", error: "Failed", running: "Pending" } as const satisfies Record<
  ApiTransaction["state"],
  Transaction["status"]
>;

export const toTransaction = ({ method, state, status_code, duration_ms, ...rest }: ApiTransaction) => ({
  ...rest, // id, url and timestamp, which have the same name on both sides
  httpRequestMethod: method,
  status: statuses[state],
  httpResponseStatusCode: status_code,
  responseTime: duration_ms,
});

/** The fields of `Transaction` that your API has nothing for. */
type Absent =
  | "apiName"
  | "cached"
  | "cacheStatus"
  | "client"
  | "networkPeerAddress"
  | "tags"
  | "tpdex"
  | "userAgentOriginal";

export type Checked = Conforms<Transaction, ReturnType<typeof toTransaction>, Absent>;
```

- Destructure what you rename and spread the rest. Lydia ignores your own fields, unless one shares a Lydia name: your
  API's `client` or `tags` is shown as Lydia's.
- Map your values too: `status` takes `"Successful"`, `"Pending"`, `"Failed"` or `"Abandoned"`. A state added to
  `ApiTransaction` fails on `statuses`. For a plain `string`, declare `statuses: Record<string, Transaction["status"]>`:
  an unknown value then reads as absent.
- Remove credentials from `url`, headers and bodies before you pass them in (see [Redaction](#redaction)).

The last line is the check: it fails on a field of the wrong type, and on a field of `Transaction` that is neither in
your type nor listed in `Absent`. When it compiles, `Checked` is your type. Export it: under `noUnusedLocals`, an unread
alias fails (`TS6196`). Each type you map has its own line, `OverviewTransaction` included. Then pass
`data.map(toTransaction)` to the page.

### When it fails

With `statusCode: status_code` in place of `httpResponseStatusCode: status_code`, the compiler reports this on the
`Checked` line (your type, printed in full, is cut to `{ … }` here):

```text
error TS2344: Type '{ … }' does not satisfy the constraint 'Transaction & Record<"httpResponseStatusCode", unknown>'.
  Property 'httpResponseStatusCode' is missing in type '{ … }' but required in type 'Record<"httpResponseStatusCode", unknown>'.
```

It names Lydia's field, not yours: look for the value under another name. With several fields missing, it reads
`is missing the following properties` and may end with a count, such as `and 4 more`.

- Your API has the value: map it to the name in the message.
- It has no such value: add the name to `Absent`. A required field has to be given, listed or not: `id`, `url`,
  `httpRequestMethod` and `timestamp`; `request` of a detail; `headers` of a message; `datetime`, `count`, `errors` and
  `cached` of a bucket.
- The message says `Types of property 'status' are incompatible`: convert the value in the mapper, or, if it is already
  right, see [below](#refused-although-your-data-is-fine).

An optional field added by a later release fails this line until you give or list it.

### What the check does not see

- **A declared return type.** Leave it inferred: with `: Transaction`, `as Transaction` or `extends Transaction`, a
  missing optional field is never reported.
- **A wrong unit.** `responseTime` and `ttfb` are in milliseconds, `tpdex` goes from 0 to 100: seconds are a number
  too.
- **Fields of nested objects.** A `DetailedTransaction` line reports a wrong type in `request` or `response`, not a
  missing optional field: check your message mapper with `HttpMessage` too.
- **`any`.** A field or a whole type of `any` passes.
- **An index signature.** With `[key: string]: unknown` on your type, a missing or misnamed optional field passes,
  listed or not.
- **A `.d.ts` file.** With `skipLibCheck`, a wrong line there reports nothing: keep the check in a `.ts` file.

### Refused although your data is fine

- The likeliest: a literal widened to `string`, as in `status: ok ? "Successful" : "Failed"`, `status: "Successful"`
  or a table without `as const` (`Type 'string' is not assignable to type …`). Write `as const` after the table or each
  literal (`"Failed" as const`), or `({ … }) satisfies Transaction` around the returned object, with the type the
  `Conforms` line checks in place of `Transaction`. `satisfies` does not reach a table declared elsewhere, and refuses a
  field of your own written in that object (`TS2353`), not one from a spread.
- A `readonly` array as `headers`, `baselineHeaders` or `body`.
- `tags` or `body` typed with an `interface`: use a `type` alias.
- A `body` typed `unknown`: cast it in the mapper, `body: api.body as HttpMessage["body"]`.
- A field present in only some members of a union: it counts as missing.
- Under `exactOptionalPropertyTypes`, `client?: string | undefined`, and any optional field typed that way: map
  `undefined` to `null`.

### Coming from 0.13

Four fields of `Transaction`, and so of `DetailedTransaction`, have a new name. The old ones are no longer read.

| Before | After |
| --- | --- |
| `method` | `httpRequestMethod` |
| `statusCode` | `httpResponseStatusCode` |
| `userAgent` | `userAgentOriginal` |
| `remoteAddress` | `networkPeerAddress` |

An optional field that a spread leaves under its old name is reported by the `Conforms` line only, and not if the new
name is in `Absent`, the return type is declared or your type has an index signature.

Code of yours has to handle `undefined` and `null` on `status` and `client` of a transaction, `response`
of a detail and, on the System page, `failureRate` of a circuit breaker. Code that reads the other optional fields of
`Transaction`, `DetailedTransaction`, `HttpMessage` and `OverviewTransaction`, or the `size` of a content source, has
to handle `null` as well as `undefined`.

The other breaking changes are in the `### Breaking` section of [CHANGELOG.md](../CHANGELOG.md).

## Develop against a local Lydia

To work on an application and Lydia together, keep the npm version in the application's `package.json` and
point your local install at a Lydia clone. The link is never committed: a lockfile or manifest that points at
your disk breaks CI and everyone else. There is no yalc and no submodule.

### Link

Build Lydia once, in the clone:

```bash
pnpm install
pnpm build
```

In the application:

```bash
pnpm link /path/to/lydia
```

pnpm adds an override (`'@msqd/lydia': link:/path/to/lydia`) to `pnpm-workspace.yaml` and `node_modules/@msqd/lydia`
becomes a symlink to the clone. When `@msqd/lydia` is already a dependency, `package.json` is left untouched
(checked with pnpm 10.34). When it is not, pnpm also adds `"@msqd/lydia": "link:/path/to/lydia"` to
`dependencies`: restore `package.json` too. Equivalent by hand, in `pnpm-workspace.yaml` (or `package.json` under
`pnpm.overrides` for older pnpm):

```yaml
overrides:
  "@msqd/lydia": link:/path/to/lydia
```

Run `pnpm install` after editing it. Do not commit the override or the lockfile changes it causes
(`git restore package.json pnpm-workspace.yaml pnpm-lock.yaml`). To come back to npm, remove the
override and run `pnpm install`.

### The edit loop

The application consumes `dist`, so rebuild Lydia after a change:

```bash
pnpm build
```

Then reload or rebuild the application. A full
`pnpm build` wipes and regenerates `dist`; a running dev server picks the change up on the next request or
after a restart.

### One copy of each UI runtime

The clone has its own `node_modules/react`, and a linked package does not resolve its peers from your
`node_modules` (pnpm warns about it on `pnpm link`: that warning is expected, and is exactly why dedupe is
needed). Lydia's code must use the application's React, never its own: two copies make hooks fail.

`@headlessui/react` and `echarts` are peers for the same reason: a second copy splits focus-trap and portal state, or ships ECharts twice.

`resolve.dedupe: ["react", "react-dom", "@headlessui/react", "echarts", "zrender"]` is **required whenever Lydia is linked**, in every Vite-based
config the application runs: Vite, vitest and Storybook. Do not count on `@vitejs/plugin-react` to set it:
recent versions do not, and a linked clone then fails with `Invalid hook call`.

```ts
// vite.config.ts
resolve: { dedupe: ["react", "react-dom", "@headlessui/react", "echarts", "zrender"] },
```

#### Vitest

```bash
pnpm add -D vitest jsdom @testing-library/react @testing-library/dom
```

```ts
// vitest.config.ts
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: { dedupe: ["react", "react-dom", "@headlessui/react", "echarts", "zrender"] },
  test: { environment: "jsdom", setupFiles: ["./vitest.setup.ts"] },
});
```

```ts
// vitest.setup.ts
// jsdom has no canvas, and zrender paints on the next frame, after the test: without a context it throws
// "Cannot set properties of null (setting 'dpr')". The context ignores drawing, measures text as empty, and
// returns itself from any call so that gradients accept their colour stops. It is defined rather than spied
// on: Vitest restores spies when a test file ends, and a frame can still fire after that.
const context: object = new Proxy(
  {},
  {
    get: (_target, property) => (property === "measureText" ? () => ({ width: 0 }) : () => context),
    set: () => true,
  },
);
Object.defineProperty(HTMLCanvasElement.prototype, "getContext", { value: () => context, configurable: true });
```

```tsx
// src/App.test.tsx
import { JsonTreeView } from "@msqd/lydia/Components/Formatter";
import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

test("renders a Lydia component that uses hooks", () => {
  render(<JsonTreeView data={{ hello: "world" }} />);
  expect(screen.getByText(/hello/)).toBeTruthy();
});
```

Without the `dedupe` line this test fails with `Invalid hook call` against a linked clone. Without the setup file, a test that renders a chart passes, then vitest exits 1 on uncaught `TypeError`s from zrender.

#### Storybook

In `.storybook/main.ts`:

```ts
import { mergeConfig } from "vite";

const config: StorybookConfig = {
  // ...
  viteFinal: (viteConfig) =>
    mergeConfig(viteConfig, { resolve: { dedupe: ["react", "react-dom", "@headlessui/react", "echarts", "zrender"] } }),
};
```

This replaces any alias, `preserveSymlinks` or path workaround for React you needed with a submodule.

#### Check

`pnpm why react` must list one version. In a production build, the React version strings must show a
single version:

```bash
grep -ohE '19\.[0-9]+\.[0-9]+' dist/assets/*.js | sort -u
```

## Security

### Trust model

Every transaction field Lydia renders (URL, headers, bodies, tags, names) comes from captured traffic, so the sender chose it. Lydia renders it as text through React, which escapes it. Two surfaces need your attention.

**HTML-returning helpers.** `formatSplitBarsTooltip`, `formatUnifiedBarsTooltip` and `formatTooltipFromData`, static methods of `ChartTooltipFormatter`, return HTML strings that ECharts writes with `innerHTML`. They escape every value they interpolate. Escape your own values the same way if you write a tooltip formatter of your own.

**URLs.** No exported helper returns a URL. `ContentRenderer` renders two kinds from captured data:

- An in-memory image body becomes `<img src="data:image/...">` and a PDF body `<iframe src="data:application/pdf...">`.
- The `source.url` you give for a body you keep elsewhere becomes `<img src>` (images, SVG included, drawn by `<img>` only) and `<a href download>`. Lydia makes no request: the browser does, on the image or the click. `source.url` is filtered by an internal check that keeps `http`, `https`, `blob` and relative URLs, protocol-relative ones included: once leading and trailing controls and spaces and every tab and newline are removed, a URL whose first two characters are each `/` or `\` points to any host, on `http`, `https` and `file:` pages; `//host/path`, `\\host/path`, `/\host/path`, `\/host/path` and `/<TAB>/host/path` all do. A `source.url` that is `javascript:`, `data:` or `file:`, or empty or made only of spaces and control characters (up to U+0020), is never an `href` or an image `src`: a "Download unavailable" notice replaces the link. Other blank-looking URLs, such as one made of a no-break space (U+00A0), U+3000 or U+200B alone, are not refused.

Links elsewhere (`NavBar`, `Menu`, `Tabs`, `SummarySection`, `ErrorFallback`) use the `href`, `to` or `homeHref` you pass, unfiltered: a `Menu` item's `href` (the `NavBar` user menu's included) goes through `linkComponent` as given.

### Serving captured bodies

The response headers of `source.url` decide whether a captured body can run in your application. Serve it:

- from a separate origin (a dedicated hostname), never from the origin of your application;
- with `Content-Disposition: attachment`, or with a sandboxing `Content-Security-Policy: sandbox` header.

Lydia names every downloaded body by one rule: the `filename` of the `Content-Disposition` header, else `file.<ext>` with the extension of the media type, else `file.bin`. A body typed as a page, a script or XML (`text/html`, `application/javascript`, `text/javascript`, `application/x-javascript`, `application/ecmascript`, `text/ecmascript`, `text/xml`, `application/xml` and every `+xml` type, such as `application/xhtml+xml`, `image/svg+xml` or `application/rss+xml`) is named `file.txt` when no filename is given, so a saved capture is never opened as a document or run; a filename the server sends is kept as is. The media type of an in-memory image is the one its data URL declares, then the `Content-Type` header. Every size shown reads through the one size format (`0 byte`, `67 byte`, `2 kB`). The header of a message shows `source.size` (body shown from its `source` only), else `message.size`, else `Content-Length`, and a card that states the size of its body (the file card of a source, a binary body, an image placeholder) shows the same one. The notice above the preview of a large body counts the text of the body instead (`Showing the first 64 kB of 2 MB.`), so it can differ from the header. `Content-Length` is the size on the wire: for a compressed body it can be smaller than the text shown, and it is shown all the same when no other size applies. A value that is not a non-negative safe integer (for `Content-Length`, a string of digits, spaces around them aside) counts as absent; with none, the header shows no size and a source card reads `size unknown`.

A browser ignores the `download` attribute on a cross-origin link, so the name it saves is the `filename` of the `Content-Disposition` header your server sends for `source.url`. Even same-origin, a `Content-Disposition` filename overrides the `download` name. Lydia sets the `download` name above on every source link, and the browser keeps it only for same-origin `blob:` sources and for same-origin responses that send no `Content-Disposition` filename. Set that filename yourself and sanitize it: no path separators, control characters or bidirectional controls, and an extension that matches the content. Also send `X-Content-Type-Options: nosniff`, so that the browser does not guess a type other than yours. A user can also open an image URL directly in a tab, where an SVG or an HTML body runs as a document of that origin.

### Content-Security-Policy

Checked in 0.6 ([#86](https://github.com/msqd/lydia/pull/86)) in headless Chromium against a built consumer, with `securitypolicyviolation` events collected: the `data:` image preview, a chart tooltip hover and the fonts of each stylesheet entry. Checked again in 0.13 ([#575](https://github.com/msqd/lydia/issues/575)) in Chromium, Firefox and WebKit, with each stylesheet entry: the tooltip of every chart, an incomplete bucket's included. Neither the PDF preview (`frame-src data:`) nor the `img-src` row for `source.url` and `blob:` was checked in a browser. Starting from `default-src 'self'`, Lydia needs:

| Directive | Value | For | Entry |
| --- | --- | --- | --- |
| `img-src` | `data:` | Image body preview | Both |
| `img-src` | origin of your `source.url`, and `blob:` when it may be a `blob:` URL | Image drawn from a `source` (not checked in a browser) | Both |
| `frame-src` | `data:` | PDF body preview (not checked in a browser) | Both |
| `font-src` | `data:` | Lato, embedded as `data:` URIs | `@msqd/lydia/styles` only |

With `theme.css` and `components.css`, your bundler emits the fonts as files served from your own origin, so `font-src 'self'` is enough. Chart tooltips, and the inline styles React sets in the browser, work under `style-src 'self'`: no `'unsafe-inline'` is needed. That policy blocks the `style` attributes of server-rendered HTML.

```
Content-Security-Policy: default-src 'self'; img-src 'self' data:; frame-src data:
```

Add the origin of your `source.url` images to `img-src` (`img-src 'self' data: https://files.example.com`), and `blob:` when `source.url` may be a `blob:` URL (`img-src 'self' data: blob: https://files.example.com`). Add `font-src 'self' data:` to that policy if you import `@msqd/lydia/styles`. Without it the browser blocks the fonts and falls back to a system font.

### Redaction

Lydia shows headers and bodies and copies `httpRequestMethod + url` as captured. Credentials appear in clear: the `Authorization`, `Cookie`, `Set-Cookie`, `Proxy-Authorization` and `X-Api-Key` values in the headers display, query-string tokens of the URL in the detail and the clipboard, and tokens in a `body`. There is no redaction prop yet: mask these values in the data you pass in.

`baselineHeaders` holds the headers as received by the proxy. It can hold credentials that the proxy strips before forwarding, and they show in clear: mask them there too.

The System page does the same: every value `SystemPage` and the System elements receive appears in the page, as given or formatted (the proxy implementation is upper-cased, failure rates are rounded, a breaker status is an icon, with its name when there is no rate, or its text when the status is unknown), and stays in the DOM even when it is cut visually. The likely carriers of a secret are an endpoint `url` (shown on the default Topology tab), an entrypoint `path`, a dependency `version` (a `git+https://<token>@…` line), `storage.url` (a `DATABASE_URL` password) and the `settings` tree; they appear in clear. Mask them before you pass them.

`settings` are plain JSON values, and masking replaces the value itself (`"****"`). A wrapper object that redacts through `toJSON` or `toString` is not honoured: the tree walks the object's own keys and shows them once the node is expanded. The `****` in the samples is that masking, done by the consumer, not by Lydia.

A circuit breaker's `failureRate` (in percent) is optional, and only a finite number shows a rate, `0` included. Missing, `null`, `NaN`, blank or any other type (`"12.5"` included) means no rate, not a rate of zero: the compact mode, which the map uses, names the state in its place, and the full mode has no "Failure rate" line. Code that reads the field from `NetworkTopology`, for example in `onCircuitBreakerChange`, must handle its absence.

A connection whose node is missing is skipped, and `Missing node for connection: <from> -> <to>` is written to the console, with the `from` and `to` ids.

Report a vulnerability through [SECURITY.md](../SECURITY.md).

## Pitfalls

| Symptom | Cause | Fix |
| --- | --- | --- |
| `Invalid hook call`, or `Cannot read properties of null (reading 'useState')` / `'useContext'` | Two copies of React: Lydia's and the application's (typical with a linked clone, or a monorepo with mixed versions). | `resolve.dedupe: ["react", "react-dom"]` in the Vite, vitest and Storybook configs. Check `pnpm why react` shows one version. |
| Components render unstyled or partly styled, with missing colours, spacing or rings (option A) | `components.css` is not imported, so Tailwind never saw Lydia's class names. | Import `@msqd/lydia/components.css` after `tailwindcss` and `theme.css`. Rebuild. |
| Tokens are missing (`var(--color-primary-500)` undefined) | `theme.css` is not imported, or imported without Tailwind in the same stylesheet. | Import `tailwindcss`, `theme.css` and `components.css` in one CSS entry. |
| Two Tailwinds in the output, resets applied twice | `@msqd/lydia/styles` imported next to your own Tailwind. | Use only one option. |
| `@theme` rejected by the CSS build | Tailwind 3. | Upgrade to Tailwind 4, or use option B. |
| Type or runtime break after `pnpm up` | A release with breaking changes. | Read the `### Breaking` sections of [CHANGELOG.md](../CHANGELOG.md) between your version and the new one before upgrading. |
| Image or PDF body preview stays blank, or Lato does not load, with a CSP violation in the console | The Content-Security-Policy blocks `data:` in `img-src`, `frame-src` or (`@msqd/lydia/styles` only) `font-src`. | Add `img-src data:` (and the origin of your `source.url` images, and `blob:` for `blob:` URLs), `frame-src data:` and, for `styles`, `font-src data:`, see [Security](#security). |
| A test that renders a chart passes, but vitest exits 1 with `TypeError: Cannot set properties of null (setting 'dpr')` | jsdom has no canvas: zrender paints on the next frame, after the test, on a null context. | Add the `vitest.setup.ts` of [Vitest](#vitest) to `test.setupFiles`. |
| Server-side rendering (`renderToString`) of a page with charts: no error, but the server output carries none of the theme's colours | Charts render on the server, those of `HistorySection` with `eagerCharts` only. Theme colours are CSS variables, read from the computed style of the document, which only the browser has. | Nothing to fix: the colours resolve on the client, so the chart takes the theme's colours there. Do not rely on them in server output. |
| A printed or captured `OverviewPage` or `HistorySection` has blank plots | A history chart mounts only once within one screen of the visible part: one that never did has no plot. | Set `eagerCharts` for a page that is printed or captured whole. |
| In a container that scrolls by itself, a history chart of `OverviewPage` or `HistorySection` mounts only as it becomes visible | The one screen of margin needs `scrollMargin`, missing before Chrome and Edge 120, Firefox 141 and Safari 26: there it reaches the page's own scrolling only, not such a container, an iframe included. In an iframe of another origin, this margin can be smaller or missing, whatever the browser. | Nothing is left blank. Set `eagerCharts` to mount every chart at once. |
| Changes in the linked clone do not show | `dist` is stale. | `pnpm build` in the clone, then restart the dev server. |

## Upgrading

Lydia is pre-1.0: a minor release may break. Before changing the version range, read the `### Breaking`
sections in [CHANGELOG.md](../CHANGELOG.md) for every release between yours and the target, apply them, then
build and run your tests.
