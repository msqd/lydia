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
 * import outside `DEPRECATED_REEXPORTS`. A specifier resolving to the src root or its `index` barrel
 * counts as Pages, as it pulls in every layer. Root files (`Settings.ts`, `index.ts`, ...) belong to
 * no layer: they are neither checked nor ranked. Same-rank imports pass.
 *
 * A second rule keeps pages apart: a shipped file under one page's folder never imports another's
 * (see `pageOf`).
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
  const target = (path: string) =>
    pageOf(
      posix
        .normalize(path)
        .replace(/^\/+/, "")
        .replace(/\.[cm]?[jt]sx?$/, ""),
    );
  if (specifier === PACKAGE) return "*";
  if (specifier.startsWith(`${PACKAGE}/`)) return target(specifier.slice(PACKAGE.length + 1));
  if (specifier.startsWith("@/")) return target(specifier.slice(2));
  if (specifier.startsWith(".")) {
    const path = relative(srcRoot, resolve(srcRoot, dirname(importer), specifier))
      .split(sep)
      .join("/");
    return path === "" || path === "." || /^index(\.[cm]?[jt]sx?)?$/.test(path) ? "*" : target(path);
  }
  return undefined;
};

/** Specifiers `importer` (relative to `src/`) imports from the folder of a page other than its own. */
const crossPageImports = (importer: string, source: string): string[] => {
  const own = pageOf(importer.split(sep).join("/"));
  if (own === undefined || own === "*") return [];
  return specifiersIn(source).filter((specifier) => {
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
  it.each(sources)("%s imports nothing from a higher layer", (file) => {
    if (DEPRECATED_REEXPORTS.includes(file.split(sep).join("/"))) return;
    expect(upwardImports(file, readFileSync(join(srcRoot, file), "utf8"))).toEqual([]);
  });

  it.each(DEPRECATED_REEXPORTS)("%s is a deprecated re-export that exists and still imports upward", (file) => {
    expect(upwardImports(file, readFileSync(join(srcRoot, file), "utf8"))).not.toEqual([]);
  });
});

describe("page boundary", () => {
  it.each(sources)("%s imports no other page's folder", (file) => {
    expect(crossPageImports(file, readFileSync(join(srcRoot, file), "utf8"))).toEqual([]);
  });
});
