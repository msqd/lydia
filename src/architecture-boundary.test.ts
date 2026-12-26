import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { importsIn, shippedSources, srcRoot } from "./sources.test-utils";

/**
 * Presentation boundary guard.
 *
 * Lydia is a pure presentation library: its components render from their props and hold no
 * data-fetching or application logic. The data layer — HTTP services, query/cache wiring,
 * routing — lives in the consuming application, never here. If a component needs remote data,
 * it takes it as a prop; the consumer fetches and passes it in.
 *
 * This guard scans the whole shipped source tree and fails CI if a logic import or an
 * HTTP call reappears, so the boundary cannot silently rot back. The direction between layers is
 * guarded by `layers.test.ts`.
 */

const matches = (pattern: RegExp) => (code: string) => pattern.test(code);

/** Imports / calls that mark data or application logic, forbidden anywhere in the library. */
const FORBIDDEN = [
  { found: matches(/@tanstack\/react-query/), why: "data fetching (react-query) — pass data via props instead" },
  {
    found: (code: string, file: string) => importsIn(code, file).some((specifier) => /Services(\/|$)/.test(specifier)),
    why: "imports a data layer (Services/*)",
  },
  { found: matches(/\bfetch\s*\(/), why: "performs an HTTP call — data must come from props" },
];

/** Why the source `code` of `file` breaks the boundary, one reason per rule broken. */
const violationsIn = (code: string, file: string): string[] =>
  FORBIDDEN.filter(({ found }) => found(code, file)).map(({ why }) => why);

describe("Services imports", () => {
  it.each([
    'import { a } from "../Services/a";',
    'import type { A } from "@/Services";',
    'export * from "../Services";',
    'export * as services from "../Services";',
    'import "../Services/register";',
    'const m = await import("../Services/a");',
  ])("catches %s", (code) => {
    expect(violationsIn(code, "a.ts")).toEqual(["imports a data layer (Services/*)"]);
  });

  it.each([
    '// import { a } from "../Services/a";',
    '/** Moved from "../Services". */',
    `const s = 'import a from "../Services/a"';`,
    'import { a } from "../ServicesList";',
  ])("lets through %s", (code) => {
    expect(violationsIn(code, "a.ts")).toEqual([]);
  });
});

describe("presentation boundary", () => {
  it("the library source holds no data or application logic", () => {
    const violations = shippedSources().flatMap((file) =>
      violationsIn(readFileSync(join(srcRoot, file), "utf8"), file).map((why) => `${file}: ${why}`),
    );
    expect(violations, `presentation layer must stay logic-free:\n${violations.join("\n")}`).toEqual([]);
  });
});
