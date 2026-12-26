import { readFileSync } from "node:fs";
import { dirname, join, posix, relative, resolve, sep } from "node:path";
import { describe, expect, it } from "vitest";
import { importsIn, shippedSources, srcRoot } from "./sources.test-utils";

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
 * import outside `DEPRECATED_REEXPORTS`. A specifier resolving to the src root or its `index` barrel
 * counts as Pages, as it pulls in every layer. Root files (`Settings.ts`, `index.ts`, ...) belong to
 * no layer: they are neither checked nor ranked. Same-rank imports pass.
 *
 * A second rule keeps pages apart: a shipped file under one page's folder never imports another's
 * (see `pageOf`).
 */

const LAYERS = ["Models", "Components", "Elements", "Pages"];
const PACKAGE = "@msqd/lydia";

/**
 * Deprecated re-exports of modules that moved up a layer. Each file imports from a higher layer on
 * purpose and is removed at 1.0, with its entry here. Any other upward import still fails.
 */
const DEPRECATED_REEXPORTS = ["Components/Charts/deprecated.ts", "Components/Facets/Variants/deprecated.ts"];

/** Rank of a path relative to `src/`, or undefined for a root file. */
const rankOfRelative = (path: string): number | undefined => {
  const rank = LAYERS.indexOf(path.split("/")[0] ?? "");
  return rank === -1 ? undefined : rank;
};

/**
 * Where a specifier lands, from the file at `importer`, as a path relative to `src/` ("" for the root); undefined for a
 * package. An alias target is resolved before it is read: `@/../src/Pages` is `Pages`.
 */
const srcTargetOf = (specifier: string, importer: string): string | undefined => {
  const fromRoot = (target: string) => resolve(srcRoot, `./${target}`);
  let path: string;
  if (specifier === PACKAGE) path = srcRoot;
  else if (specifier.startsWith(`${PACKAGE}/`)) path = fromRoot(specifier.slice(PACKAGE.length + 1));
  else if (specifier.startsWith("@/")) path = fromRoot(specifier.slice(2));
  else if (specifier.startsWith(".")) path = resolve(srcRoot, dirname(importer), specifier);
  else return undefined;
  return relative(srcRoot, path).split(sep).join("/");
};

/** The src root or its `index` barrel. */
const isRoot = (target: string) => target === "" || /^index(\.[cm]?[jt]sx?)?$/.test(target);

/** Rank a specifier lands in; undefined when unranked. The root and its barrel pull in every layer. */
const rankOfSpecifier = (specifier: string, importer: string): number | undefined => {
  const target = srcTargetOf(specifier, importer);
  if (target === undefined) return undefined;
  return isRoot(target) ? LAYERS.length - 1 : rankOfRelative(target);
};

/** Specifiers `importer` (relative to `src/`) imports from a higher layer than its own. */
const upwardImports = (importer: string, source: string): string[] => {
  const own = rankOfRelative(importer);
  if (own === undefined) return [];
  return importsIn(source, importer).filter((specifier) => {
    const target = rankOfSpecifier(specifier, importer);
    return target !== undefined && target > own;
  });
};

/**
 * Page folders: `Pages/<Page>`, except under `GROUPED_PAGES`, where each child folder is a page of
 * its own (`Pages/Transactions/List` and `Pages/Transactions/Detail` are two pages). A file that
 * sits directly in `Pages/` or in a group (`Pages/index.ts`, `Pages/Transactions/index.ts`) is no
 * page's: those barrels may import every page.
 */
const GROUPED_PAGES = ["Transactions"];

/** The page folder a path relative to `src/` belongs to, `"*"` for the barrels that reach every page, else undefined. */
const pageOf = (path: string): string | undefined => {
  const [layer, first, second] = posix.normalize(path).replace(/^\/+/, "").split("/");
  if (layer !== "Pages") return undefined;
  const isFile = (segment: string | undefined) => segment !== undefined && /\.[cm]?[jt]sx?$/.test(segment);
  if (first === undefined || /^index(\.|$)/.test(first)) return "*";
  if (isFile(first)) return undefined;
  if (!GROUPED_PAGES.includes(first)) return first;
  if (second === undefined || second === "index") return first;
  return isFile(second) ? undefined : `${first}/${second}`;
};

/** Page folder an import specifier lands in, from the file at `importer` (relative to `src/`). */
const pageOfSpecifier = (specifier: string, importer: string): string | undefined => {
  const target = srcTargetOf(specifier, importer);
  if (target === undefined) return undefined;
  return isRoot(target) ? "*" : pageOf(target.replace(/\.[cm]?[jt]sx?$/, ""));
};

/** Specifiers `importer` (relative to `src/`) imports from the folder of a page other than its own. */
const crossPageImports = (importer: string, source: string): string[] => {
  const own = pageOf(importer);
  if (own === undefined || own === "*") return [];
  return importsIn(source, importer).filter((specifier) => {
    const target = pageOfSpecifier(specifier, importer);
    return target !== undefined && target !== own;
  });
};

describe("crossPageImports", () => {
  it.each([
    ["Pages/Explorer/a.tsx", 'import { A } from "@msqd/lydia/Pages/Transactions/List";'],
    ["Pages/Explorer/a.tsx", "import { A } from '../Transactions/Detail';"],
    ["Pages/Alerts/a.tsx", 'import { A } from "@/Pages/Transactions/List/TransactionsListPage";'],
    ["Pages/Alerts/Sections/a.tsx", 'import { A } from "../../Explorer";'],
    ["Pages/Transactions/Detail/a.tsx", 'import { A } from "../List";'],
    ["Pages/Transactions/List/a.tsx", 'import { A } from "@msqd/lydia/Pages/Transactions/Detail/Components";'],
    ["Pages/Explorer/a.tsx", 'import { A } from "@msqd/lydia/Pages/Transactions";'],
    ["Pages/Explorer/a.tsx", 'import { A } from "@msqd/lydia/Pages";'],
    ["Pages/Explorer/a.tsx", 'import { A } from "@msqd/lydia";'],
    ["Pages/Explorer/a.tsx", 'import { A } from "../..";'],
    ["Pages/Explorer/a.tsx", 'const m = await import("../Alerts");'],
    ["Pages/Explorer/a.tsx", 'export * from "@/Pages/Alerts/AlertsPage";'],
    ["Pages/Transactions/Detail/a.tsx", 'import { A } from "@msqd/lydia/Pages/Transactions";'],
    ["Pages/Explorer/a.tsx", 'import { A } from "@/../src/Pages/Alerts";'],
    ["Pages/Explorer/a.tsx", 'import { A } from "@//Pages/Alerts";'],
    ["Pages/Explorer/a.tsx", 'import { A } from "@msqd/lydia/../src/Pages/Alerts";'],
    ["Pages/Explorer/a.tsx", 'import { A } from "@/index";'],
  ])("%s catches %s", (importer, source) => {
    expect(crossPageImports(importer, source)).toHaveLength(1);
  });

  // A file extension in the specifier changes nothing: handled like the same import without it.
  it.each([
    ["Pages/Explorer/a.tsx", '"@msqd/lydia/Pages/Transactions/index"', '"@msqd/lydia/Pages/Transactions/index.js"'],
    ["Pages/Explorer/a.tsx", '"../Transactions/index"', '"../Transactions/index.ts"'],
    ["Pages/Explorer/a.tsx", '"@msqd/lydia/Pages/index"', '"@msqd/lydia/Pages/index.mjs"'],
    ["Pages/Transactions/Detail/a.tsx", '"../List/index"', '"../List/index.tsx"'],
    ["Pages/Transactions/Detail/a.tsx", '"../index"', '"../index.jsx"'],
    ["Pages/Transactions/Detail/a.tsx", '"./index"', '"./index.ts"'],
  ])("%s handles %s and %s alike", (importer, bare, withExtension) => {
    const [without, withExt] = [bare, withExtension].map(
      (specifier) => crossPageImports(importer, `import { A } from ${specifier};`).length,
    );
    expect(withExt).toBe(without);
  });

  it.each([
    ["Pages/Explorer/a.tsx", 'import { A } from "@msqd/lydia/Pages/Transactions/index.js";'],
    ["Pages/Explorer/a.tsx", 'import { A } from "../Transactions/index.ts";'],
  ])("%s catches %s", (importer, source) => {
    expect(crossPageImports(importer, source)).toHaveLength(1);
  });

  it.each([
    ["Pages/Explorer/a.tsx", 'import { A } from "./b";'],
    ["Pages/Explorer/a.tsx", 'import { A } from "@msqd/lydia/Pages/Explorer/b";'],
    ["Pages/Alerts/Sections/a.tsx", 'import { A } from "../AlertsPage";'],
    ["Pages/Transactions/List/a.tsx", 'import { A } from "./b";'],
    ["Pages/Transactions/List/a.tsx", 'import { A } from "@msqd/lydia/Pages/Transactions/List/b";'],
    ["Pages/Explorer/a.tsx", 'import { A } from "@msqd/lydia/Elements/Transactions";'],
    ["Pages/Explorer/a.tsx", 'import { A } from "@msqd/lydia/Components/Dialog";'],
    ["Pages/Explorer/a.tsx", 'import { useState } from "react";'],
    ["Pages/index.ts", 'export * from "./Alerts";'],
    ["Pages/Transactions/index.ts", 'export { A } from "./List";'],
    ["Pages/Transactions/index.ts", 'export { A } from "./Detail";'],
    ["Pages/Transactions/Detail/index.ts", 'export { A } from "./TransactionsDetailPage";'],
    ["Elements/Transactions/a.tsx", 'import { A } from "@msqd/lydia/Pages/Alerts";'],
    ["Settings.ts", 'import { A } from "@msqd/lydia/Pages/Alerts";'],
  ])("%s lets through %s", (importer, source) => {
    expect(crossPageImports(importer, source)).toEqual([]);
  });
});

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
    ["Models/Http/a.ts", 'import { A } from "@/../src/Pages/Alerts";'],
    ["Models/Http/a.ts", 'import { A } from "@msqd/lydia/../src/Pages/Alerts";'],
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
    // biome-ignore lint/suspicious/noTemplateCurlyInString: the string is source code under test, a dynamic import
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
  it.each(shippedSources())("%s imports nothing from a higher layer", (file) => {
    if (DEPRECATED_REEXPORTS.includes(file)) return;
    expect(upwardImports(file, readFileSync(join(srcRoot, file), "utf8"))).toEqual([]);
  });

  it.each(DEPRECATED_REEXPORTS)("%s is a deprecated re-export that exists and still imports upward", (file) => {
    expect(upwardImports(file, readFileSync(join(srcRoot, file), "utf8"))).not.toEqual([]);
  });
});

describe("page boundary", () => {
  it.each(shippedSources())("%s imports no other page's folder", (file) => {
    expect(crossPageImports(file, readFileSync(join(srcRoot, file), "utf8"))).toEqual([]);
  });
});
