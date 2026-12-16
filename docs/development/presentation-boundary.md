# Presentation boundary

Lydia is a **pure presentation library**. Components render from their props and hold no
data-fetching or application logic. The data layer — HTTP services, query/cache wiring, routing,
application state — lives in the **consuming application**, never in Lydia.

## The rule

- A component that needs remote data **receives it as a prop**. The consumer fetches, Lydia renders.
- No imports of a data/query client (e.g. `@tanstack/react-query`) in presentation code.
- No `fetch()` / HTTP calls, no imports from a `Services/*` layer.
- Container/presentational split: keep the presentational component here; the query-bound
  container belongs to the consumer.

Why: one obvious way to use a component (feed it props), snapshot-testable in isolation, reusable
across consumers, and no hidden coupling to how any one app loads its data.

## Where the line sits

| Layer | Home |
| --- | --- |
| `Components/`, `Elements/` — presentation, props-driven | **Lydia** |
| `Models/` — the prop contracts a component renders, plus pure, framework-free functions (`resolveDateRange`, `endpointHealth`, `mediaTypeKind`, `diffHeaders`, `safeUrl`, the internal `Formatting` module); no React hooks | **Lydia** |
| Data fetching, query/cache, HTTP services, routing, orchestration | **Consumer** |

## Enforcement

Two executable guards run in the `unit` test project, so a regression fails CI:

- `src/architecture-boundary.test.ts` scans the whole shipped source tree and fails on any forbidden
  import or HTTP call.
- `src/layers.test.ts` ranks the layers Models 0, Components 1, Elements 2, Pages 3 and, bar the two files below,
  fails on any import, by package name, `@/` alias or relative path, from a lower rank into a higher one. Same-rank
  imports pass; a file under `Pages/<Page>/` that imports another page's folder (`Pages/Transactions/List`
  and `Pages/Transactions/Detail` are two pages) fails too; root files (`Settings.ts`, `index.ts`) belong to no layer. An import of the root barrel
  (`@msqd/lydia`, `@/index`, `../..`) counts as Pages, as it pulls in every layer.
  Two files are exempt by exact path, `Components/Charts/deprecated.ts` and `Components/Facets/Variants/deprecated.ts`: deprecated re-exports of modules that moved up to `Elements/`, they import upward on purpose.
  Both go at 1.0, with their `DEPRECATED_REEXPORTS` entry in the test; any other upward import still fails.
