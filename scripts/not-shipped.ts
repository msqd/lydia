/**
 * The one rule for what the package does not ship: tests, stories, samples, type tests, benchmarks,
 * test helpers and snapshots. Read by vite.config.ts (entries), src/sources.test-utils.ts (shipped
 * sources), package-exports.test.ts (the config files) and package-contents.test.ts (the packed files).
 *
 * `tsconfig.build.json` and `biome.jsonc` are JSON and cannot import it: the `exclude` of one and the
 * override globs of the other repeat the rule, and package-exports.test.ts fails when they disagree.
 *
 * Matches a path relative to `src/` or `dist/`, source (`.tsx`) or built (`.js`, `.d.ts`), with
 * either separator.
 */
export const NOT_SHIPPED =
  /\.(?:stories|test|test-d|bench|samples|test-utils)\.(?:d\.)?[jt]sx?$|(?:^|[/\\])Testing\.(?:d\.)?[jt]sx?$|(?:^|[/\\])__snapshots__[/\\]/;
