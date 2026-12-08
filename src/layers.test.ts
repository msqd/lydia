import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, posix, relative, resolve, sep } from "node:path";
import { describe, expect, it } from "vitest";
import { NOT_SHIPPED } from "../scripts/not-shipped";

/**
 * Layer direction guard.
 *
 * The shipped tree is ranked Models (0) < Components (1) < Elements (2) < Pages (3). A file may
 * import from its own rank or a lower one, never from a higher one: Models holds types and pure,
 * framework-free functions, Components render from props, Elements compose Components for a
 * domain, Pages compose Elements.
 *
 * The guard scans the whole shipped source tree, by package name (`@msqd/lydia/Pages/...`), by `@/`
 * alias and by relative path (`../../Pages/...`), in any quote style, and fails CI on any upward
 * import. A specifier resolving to the src root or its `index` barrel counts as Pages, as it pulls
 * in every layer. Root files (`Settings.ts`, `index.ts`, ...) belong to no layer: they are neither
 * checked nor ranked. Same-rank imports pass.
 */

const LAYERS = ["Models", "Components", "Elements", "Pages"];
const PACKAGE = "@msqd/lydia";

const srcRoot = resolve(__dirname);

/**
 * Deprecated re-exports of modules that moved up a layer. Each file imports from a higher layer on
 * purpose and is removed at 1.0, with its entry here. Any other upward import still fails.
 */
const DEPRECATED_REEXPORTS = ["Components/Charts/deprecated.ts", "Components/Facets/Variants/deprecated.ts"];

const sources = (readdirSync(srcRoot, { recursive: true }) as string[]).filter(
  (file) => /\.[cm]?tsx?$/.test(file) && !NOT_SHIPPED.test(file),
);

/** Rank of a path relative to `src/`, or undefined for a root file. */
const rankOfRelative = (path: string): number | undefined => {
  const rank = LAYERS.indexOf(path.split(sep).join("/").split("/")[0] ?? "");
  return rank === -1 ? undefined : rank;
};

/** Specifiers of static, side-effect, re-export and dynamic imports, in any quote style (backtick included). */
const specifiersIn = (source: string): string[] =>
  [...source.matchAll(/\b(?:from|import)\s*\(?\s*["'`]([^"'`]+)["'`]/g)].map((match) => match[1] as string);

/** Rank of a path relative to `src/` an import lands on: the root and its `index` barrel pull in every layer. */
const rankOfTarget = (target: string): number | undefined => {
  const path = posix.normalize(target).replace(/^\/+/, "");
  if (path === "" || path === "." || /^index(\.[cm]?[jt]sx?)?$/.test(path)) return LAYERS.length - 1;
  return rankOfRelative(path);
};

/** Rank a specifier lands in, from the file at `importer` (relative to `src/`); undefined when unranked. */
const rankOfSpecifier = (specifier: string, importer: string): number | undefined => {
  if (specifier === PACKAGE) return LAYERS.length - 1;
  if (specifier.startsWith(`${PACKAGE}/`)) return rankOfTarget(specifier.slice(PACKAGE.length + 1));
  if (specifier.startsWith("@/")) return rankOfTarget(specifier.slice(2));
  if (specifier.startsWith(".")) {
    return rankOfTarget(relative(srcRoot, resolve(srcRoot, dirname(importer), specifier)));
  }
  return undefined;
};

/** Specifiers `importer` (relative to `src/`) imports from a higher layer than its own. */
const upwardImports = (importer: string, source: string): string[] => {
  const own = rankOfRelative(importer);
  if (own === undefined) return [];
  return specifiersIn(source).filter((specifier) => {
    const target = rankOfSpecifier(specifier, importer);
    return target !== undefined && target > own;
  });
};

describe("upwardImports", () => {
  it.each([
    ["Models/Http/a.ts", 'import { A } from "@msqd/lydia/Components/Badges";'],
    ["Models/Http/a.ts", "import { A } from '@msqd/lydia/Elements/Http';"],
    ["Models/Http/a.ts", 'import "../../Pages/Alerts";'],
    ["Models/Http/a.ts", 'const m = await import("@msqd/lydia/Components/Badges");'],
    ["Components/Cards/a.tsx", 'import { A } from "@msqd/lydia/Elements/Http";'],
    ["Components/Cards/a.tsx", "import { A } from '../../Pages/Alerts';"],
    ["Components/Cards/a.tsx", 'export * from "@msqd/lydia/Pages/Alerts";'],
    ["Elements/Http/a.tsx", 'import { A } from "@msqd/lydia/Pages/Alerts";'],
    ["Elements/Http/a.tsx", 'import { A } from "../../Pages/Alerts";'],
    ["Elements/Http/a.tsx", 'const m = await import("../../Pages/Alerts");'],
    ["Elements/Http/a.tsx", 'import { A } from "@msqd/lydia";'],
    ["Models/Http/a.ts", 'export { AlertsPage } from "@/Pages/Alerts";'],
    ["Components/Cards/a.tsx", 'import { A } from "@/Elements/Http";'],
    ["Elements/Http/a.tsx", 'const m = await import("@/Pages/Alerts");'],
    ["Models/Http/a.ts", 'import { A } from "../..";'],
    ["Components/Cards/a.tsx", 'import { A } from "../../index";'],
    ["Components/Cards/a.tsx", 'import { A } from "../../index.ts";'],
    ["Elements/Http/a.tsx", 'import { A } from "@msqd/lydia/index";'],
    ["Elements/Http/a.tsx", 'import { A } from "@/index";'],
    ["Models/Http/a.ts", "const m = await import(`../../Pages/Alerts`);"],
    ["Elements/Http/a.tsx", "const m = await import(`@msqd/lydia/Pages/Alerts`);"],
    ["Elements/Http/a.tsx", "import { A } from `@/Pages/Alerts`;"],
    ["Models/Http/a.ts", 'import { A } from "@/Models/../Pages/Alerts";'],
    ["Components/Cards/a.tsx", 'import { A } from "@msqd/lydia/./Pages/Explorer";'],
    ["Models/Http/a.ts", 'import { A } from "@/./Pages/Alerts";'],
    ["Models/Http/a.ts", 'import { A } from "@//Pages/Alerts";'],
    ["Models/Http/a.ts", 'import { A } from "@msqd/lydia//Pages/Alerts";'],
  ])("%s catches %s", (importer, source) => {
    expect(upwardImports(importer, source)).toHaveLength(1);
  });

  it.each([
    ["Models/Http/a.ts", 'import type { A } from "@msqd/lydia/Models/Http/body";'],
    ["Models/Http/a.ts", 'import { A } from "./body";'],
    ["Components/Cards/a.tsx", 'import { A } from "@msqd/lydia/Models/Http/body";'],
    ["Components/Cards/a.tsx", 'import { A } from "../Badges";'],
    ["Components/Charts/a.tsx", 'import { A } from "../../Settings";'],
    ["Elements/Http/a.tsx", 'import { A } from "@msqd/lydia/Components/Badges";'],
    ["Elements/Http/a.tsx", 'import { A } from "../System";'],
    ["Pages/Alerts/a.tsx", 'import { A } from "@msqd/lydia/Elements/Http";'],
    ["Pages/Alerts/a.tsx", 'import { A } from "../Explorer";'],
    ["Pages/Alerts/a.tsx", 'import { useState } from "react";'],
    ["index.ts", 'export * from "./Pages";'],
    ["Settings.ts", 'import { A } from "@msqd/lydia/Pages/Alerts";'],
    ["Components/Cards/a.tsx", 'import { A } from "@/Models/Http/body";'],
    ["Components/Cards/a.tsx", "const m = await import(`../Badges`);"],
    ["Components/Cards/a.tsx", "const m = await import(`../Badges/${name}`);"],
    ["Pages/Alerts/a.tsx", 'import { A } from "../..";'],
    ["Pages/Alerts/a.tsx", 'import { A } from "@/index";'],
    ["Models/Http/a.ts", 'import { A } from "@/Settings";'],
    ["index.ts", 'export * from "@/Pages";'],
  ])("%s lets through %s", (importer, source) => {
    expect(upwardImports(importer, source)).toEqual([]);
  });
});

describe("layer direction", () => {
  it.each(sources)("%s imports nothing from a higher layer", (file) => {
    if (DEPRECATED_REEXPORTS.includes(file.split(sep).join("/"))) return;
    expect(upwardImports(file, readFileSync(join(srcRoot, file), "utf8"))).toEqual([]);
  });

  it.each(DEPRECATED_REEXPORTS)("%s is a deprecated re-export that exists and still imports upward", (file) => {
    expect(upwardImports(file, readFileSync(join(srcRoot, file), "utf8"))).not.toEqual([]);
  });
});
