import { resolve } from "node:path";
import ts from "typescript6";
import { beforeAll, describe, expect, it } from "vitest";
import * as oldCharts from "./Components/Charts";
import * as oldVariants from "./Components/Facets/Variants";
import * as elementsCharts from "./Elements/Charts";
import * as elementsFacets from "./Elements/Facets";
import * as transactionElements from "./Elements/Transactions";
import { useClientSideTransactions as elementsHook } from "./Elements/Transactions";
import * as rootExports from "./index";
import { useClientSideTransactions as rootHook } from "./index";
import * as oldOverviewComponents from "./Pages/Overview/Sections/Components";
import * as oldDetail from "./Pages/Transactions/Detail";
import * as oldDetailComponents from "./Pages/Transactions/Detail/Components";
import { useClientSideTransactions as oldPathHook } from "./Pages/Transactions/List";

/**
 * Deprecated import paths stay importable until a major, and TypeScript flags each use: the
 * language service reports them as deprecated (editors strike them through).
 */

const root = resolve(__dirname, "..");
const probe = resolve(__dirname, "deprecation-probe.ts");

const config = ts.readConfigFile(resolve(root, "tsconfig.app.json"), ts.sys.readFile).config;
const parsed = ts.parseJsonConfigFileContent(config, ts.sys, root);

/** The probe file of the case being checked. A new version makes the service drop all it knew of the one before. */
let probed = { source: "", version: 0 };

const host: ts.LanguageServiceHost = {
  getCompilationSettings: () => parsed.options,
  getScriptFileNames: () => [probe],
  getScriptVersion: (name) => (name === probe ? String(probed.version) : "0"),
  getScriptSnapshot: (name) => {
    if (name === probe) return ts.ScriptSnapshot.fromString(probed.source);
    const text = ts.sys.readFile(name);
    return text === undefined ? undefined : ts.ScriptSnapshot.fromString(text);
  },
  getCurrentDirectory: () => root,
  getDefaultLibFileName: ts.getDefaultLibFilePath,
  fileExists: ts.sys.fileExists,
  readFile: ts.sys.readFile,
  readDirectory: ts.sys.readDirectory,
};

/** One for every case: building one costs more than checking a probe with it. */
const service = ts.createLanguageService(host);

// Reading the library, here through its root barrel, can take longer than a test's default timeout on a loaded machine.
beforeAll(() => {
  probed = { source: 'import "@msqd/lydia";', version: probed.version + 1 };
  service.getSemanticDiagnostics(probe);
}, 60_000);

/** Texts of the deprecation hints TypeScript reports on `source`, checked as if it lived in `src/`. */
function deprecatedUses(source: string): string[] {
  probed = { source, version: probed.version + 1 };
  // An unresolved import would flag nothing: the probe must type-check cleanly.
  expect(
    service
      .getSemanticDiagnostics(probe)
      .map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n")),
  ).toEqual([]);
  return service
    .getSuggestionDiagnostics(probe)
    .filter((diagnostic) => diagnostic.reportsDeprecated)
    .map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n"));
}

describe("old path of the client-side transactions hook", () => {
  it("is the same hook as the Elements and root exports", () => {
    expect(oldPathHook).toBe(elementsHook);
    expect(rootHook).toBe(elementsHook);
  });

  it.each([
    ['import { useClientSideTransactions } from "@msqd/lydia/Pages/Transactions/List";\nuseClientSideTransactions;'],
    [
      'import type { ClientSideTransactions } from "@msqd/lydia/Pages/Transactions/List";\nexport let a: ClientSideTransactions;',
    ],
    [
      'import type { ClientSideTransactionsOptions } from "@msqd/lydia/Pages/Transactions/List";\nexport let a: ClientSideTransactionsOptions;',
    ],
  ])("is flagged as deprecated by TypeScript: %s", (source) => {
    expect(deprecatedUses(source)).not.toEqual([]);
  });

  it.each([
    ['import { useClientSideTransactions } from "@msqd/lydia/Elements/Transactions";\nuseClientSideTransactions;'],
    ['import { useClientSideTransactions } from "@msqd/lydia";\nuseClientSideTransactions;'],
    ['import { TransactionsListPage } from "@msqd/lydia/Pages/Transactions/List";\nTransactionsListPage;'],
  ])("leaves the new paths unflagged: %s", (source) => {
    expect(deprecatedUses(source)).toEqual([]);
  });
});

describe("old paths of the transaction detail components", () => {
  it("are the same components as the Elements exports", () => {
    expect(oldDetailComponents.DownloadButton).toBe(transactionElements.DownloadButton);
    expect(oldDetailComponents.TransactionMessage).toBe(transactionElements.TransactionMessage);
    expect(oldDetailComponents.TransactionMetadata).toBe(transactionElements.TransactionMetadata);
    expect(oldDetail.BodyPreview).toBe(transactionElements.BodyPreview);
    expect(oldDetail.ContentRenderer).toBe(transactionElements.ContentRenderer);
  });

  it("do not re-export DownloadLink, which was never exported at the old path", () => {
    expect("DownloadLink" in oldDetailComponents).toBe(false);
    expect(typeof transactionElements.DownloadLink).toBe("function");
  });

  const components = "@msqd/lydia/Pages/Transactions/Detail/Components";
  const detail = "@msqd/lydia/Pages/Transactions/Detail";

  it.each([
    ...["DownloadButton", "TransactionMessage", "TransactionMetadata"].map(
      (name) => `import { ${name} } from "${components}";\n${name};`,
    ),
    ...["DownloadButtonProps", "TransactionMessageProps", "TransactionMetadataProps"].map(
      (name) => `import type { ${name} } from "${components}";\nexport let a: ${name};`,
    ),
    ...["BodyPreview", "ContentRenderer"].map((name) => `import { ${name} } from "${detail}";\n${name};`),
    ...["BodyPreviewProps", "ContentRendererProps", "ContentSource"].map(
      (name) => `import type { ${name} } from "${detail}";\nexport let a: ${name};`,
    ),
  ])("are flagged as deprecated by TypeScript: %s", (source) => {
    expect(deprecatedUses(source)).not.toEqual([]);
  });

  it.each([
    'import { TransactionMetadata, ContentRenderer } from "@msqd/lydia/Elements/Transactions";\nTransactionMetadata;\nContentRenderer;',
    'import { TransactionDetail, TransactionsList } from "@msqd/lydia/Elements/Transactions";\nTransactionDetail;\nTransactionsList;',
    `import { TransactionsDetailPage } from "${detail}";\nTransactionsDetailPage;`,
  ])("leaves the new paths unflagged: %s", (source) => {
    expect(deprecatedUses(source)).toEqual([]);
  });
});

describe("old interfaces of the transaction detail", () => {
  it("merge an augmentation from the old path into the deprecated subinterface, which still compiles", () => {
    const source = [
      'import type { ContentRendererProps } from "@msqd/lydia/Pages/Transactions/Detail";',
      'declare module "@msqd/lydia/Pages/Transactions/Detail" {',
      "  interface ContentRendererProps {",
      "    extra?: string;",
      "  }",
      "}",
      'export let a: ContentRendererProps["extra"];',
    ].join("\n");
    // deprecatedUses asserts there is no semantic diagnostic: the merged `extra` member resolves.
    expect(deprecatedUses(source)).not.toEqual([]);
  });

  it("keeps TransactionsDetailPageProps mergeable and unflagged", () => {
    const source = [
      'import type { TransactionsDetailPageProps } from "@msqd/lydia/Pages/Transactions/Detail";',
      'declare module "@msqd/lydia/Pages/Transactions/Detail" {',
      "  interface TransactionsDetailPageProps {",
      "    extra?: string;",
      "  }",
      "}",
      'export let a: TransactionsDetailPageProps["extra"];',
    ].join("\n");
    expect(deprecatedUses(source)).toEqual([]);
  });
});

describe("the variant of the transactions list page", () => {
  const props = 'import type { TransactionsListPageProps } from "@msqd/lydia/Pages/Transactions/List";\n';

  it("is flagged as deprecated by TypeScript", () => {
    expect(deprecatedUses(`${props}declare const page: TransactionsListPageProps;\npage.variant;`)).not.toEqual([]);
  });

  it("leaves the other props of the page unflagged", () => {
    expect(deprecatedUses(`${props}declare const page: TransactionsListPageProps;\npage.transactions;`)).toEqual([]);
  });
});

describe("old paths of the domain charts and the performance facet", () => {
  it.each([
    ["TransactionsChart", oldCharts.TransactionsChart, elementsCharts.TransactionsChart, rootExports.TransactionsChart],
    [
      "SummaryPerformancesChart",
      oldCharts.SummaryPerformancesChart,
      elementsCharts.SummaryPerformancesChart,
      rootExports.SummaryPerformancesChart,
    ],
    [
      "createThinBarSeries",
      oldCharts.createThinBarSeries,
      elementsCharts.createThinBarSeries,
      rootExports.createThinBarSeries,
    ],
    [
      "createWideBarSeries",
      oldCharts.createWideBarSeries,
      elementsCharts.createWideBarSeries,
      rootExports.createWideBarSeries,
    ],
    [
      "ChartTooltipFormatter",
      oldCharts.ChartTooltipFormatter,
      elementsCharts.ChartTooltipFormatter,
      rootExports.ChartTooltipFormatter,
    ],
    ["PerformanceFacet", oldVariants.PerformanceFacet, elementsFacets.PerformanceFacet, rootExports.PerformanceFacet],
  ])("%s is the same value at the old path, the Elements path and the root", (_name, old, elements, atRoot) => {
    expect(old).toBe(elements);
    expect(atRoot).toBe(elements);
  });

  it.each([
    ['import { TransactionsChart } from "@msqd/lydia/Components/Charts";\nTransactionsChart;'],
    ['import { SummaryPerformancesChart } from "@msqd/lydia/Components/Charts";\nSummaryPerformancesChart;'],
    ['import { createThinBarSeries } from "@msqd/lydia/Components/Charts";\ncreateThinBarSeries;'],
    ['import { createWideBarSeries } from "@msqd/lydia/Components/Charts";\ncreateWideBarSeries;'],
    ['import { ChartTooltipFormatter } from "@msqd/lydia/Components/Charts";\nChartTooltipFormatter;'],
    [
      'import type { TransactionsChartProps } from "@msqd/lydia/Components/Charts";\nexport let a: TransactionsChartProps;',
    ],
    ['import type { TooltipData } from "@msqd/lydia/Components/Charts";\nexport let a: TooltipData;'],
    ['import type { SplitTooltipParams } from "@msqd/lydia/Components/Charts";\nexport let a: SplitTooltipParams;'],
    [
      'import type { SummaryPerformancesChartProps } from "@msqd/lydia/Components/Charts";\nexport let a: SummaryPerformancesChartProps;',
    ],
    ['import type { ThinBarChartProps } from "@msqd/lydia/Components/Charts";\nexport let a: ThinBarChartProps;'],
    ['import type { WideBarChartProps } from "@msqd/lydia/Components/Charts";\nexport let a: WideBarChartProps;'],
    [
      'import type { ChartTooltipFormatter } from "@msqd/lydia/Components/Charts";\nexport let a: ChartTooltipFormatter;',
    ],
    ['import type { ChartTooltipFormatter } from "@msqd/lydia/Components";\nexport let a: ChartTooltipFormatter;'],
    ['import { PerformanceFacet } from "@msqd/lydia/Components/Facets";\nPerformanceFacet;'],
    ['import { PerformanceFacet } from "@msqd/lydia/Components/Facets/Variants";\nPerformanceFacet;'],
    [
      'import type { PerformanceFacetProps } from "@msqd/lydia/Components/Facets/Variants";\nexport let a: PerformanceFacetProps;',
    ],
  ])("is flagged as deprecated by TypeScript: %s", (source) => {
    expect(deprecatedUses(source)).not.toEqual([]);
  });

  it.each([
    [
      'import { TransactionsChart, SummaryPerformancesChart } from "@msqd/lydia/Elements/Charts";\nTransactionsChart;\nSummaryPerformancesChart;',
    ],
    ['import { PerformanceFacet } from "@msqd/lydia/Elements/Facets";\nPerformanceFacet;'],
    ['import { TransactionsChart, PerformanceFacet } from "@msqd/lydia";\nTransactionsChart;\nPerformanceFacet;'],
    [
      'import { SummaryRateChart, ChartBarCalculator } from "@msqd/lydia/Components/Charts";\nSummaryRateChart;\nChartBarCalculator;',
    ],
  ])("leaves the new paths and the staying exports unflagged: %s", (source) => {
    expect(deprecatedUses(source)).toEqual([]);
  });

  it("merges an augmentation from the old path into the deprecated subinterface, which still compiles", () => {
    const source = [
      'import type { ThinBarChartProps } from "@msqd/lydia/Components/Charts";',
      'declare module "@msqd/lydia/Components/Charts" {',
      "  interface ThinBarChartProps {",
      "    extra?: string;",
      "  }",
      "}",
      'export let a: ThinBarChartProps["extra"];',
    ].join("\n");
    // deprecatedUses asserts there is no semantic diagnostic: the merged `extra` member resolves.
    expect(deprecatedUses(source)).not.toEqual([]);
  });
});

describe("old path of the transactions history view", () => {
  it("is the same component as the Elements and root exports", () => {
    expect(oldOverviewComponents.TransactionsHistoryView).toBe(elementsCharts.TransactionsHistoryView);
    expect(rootExports.TransactionsHistoryView).toBe(elementsCharts.TransactionsHistoryView);
  });

  it("is flagged as deprecated by TypeScript", () => {
    expect(
      deprecatedUses(
        'import { TransactionsHistoryView } from "@msqd/lydia/Pages/Overview/Sections/Components";\nTransactionsHistoryView;',
      ),
    ).not.toEqual([]);
  });

  it("leaves the new path unflagged", () => {
    expect(
      deprecatedUses(
        'import { TransactionsHistoryView } from "@msqd/lydia/Elements/Charts";\nTransactionsHistoryView;',
      ),
    ).toEqual([]);
  });
});
