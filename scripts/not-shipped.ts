/**
 * The one rule for what the package does not ship: tests, stories, samples, type tests, benchmarks,
 * test helpers and snapshots. Read by vite.config.ts (entries), package-exports.test.ts (shipped
 * imports) and package-contents.test.ts (the packed files).
 *
 * `tsconfig.build.json` is JSON and cannot import it: its `exclude` repeats the rule, and
 * package-exports.test.ts fails when the two disagree.
 *
 * Matches a path relative to `src/` or `dist/`, source (`.tsx`) or built (`.js`, `.d.ts`), with
 * either separator.
 */
export const NOT_SHIPPED =
  /\.(?:stories|test|test-d|bench|samples|test-utils)\.(?:d\.)?[jt]sx?$|(?:^|[/\\])Testing\.(?:d\.)?[jt]sx?$|(?:^|[/\\])__snapshots__[/\\]/;
