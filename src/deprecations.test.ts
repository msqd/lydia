import { resolve } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import * as elements from "./Elements/Transactions";
import { useClientSideTransactions as rootHook } from "./index";
import * as oldDetail from "./Pages/Transactions/Detail";
import * as oldDetailComponents from "./Pages/Transactions/Detail/Components";
import { useClientSideTransactions as oldPathHook } from "./Pages/Transactions/List";

const elementsHook = elements.useClientSideTransactions;

/**
 * Deprecated import paths stay importable until a major, and TypeScript flags each use: the
 * language service reports them as deprecated (editors strike them through).
 */

const root = resolve(__dirname, "..");
const probe = resolve(__dirname, "deprecation-probe.ts");

/** Texts of the deprecation hints TypeScript reports on `source`, checked as if it lived in `src/`. */
function deprecatedUses(source: string): string[] {
  const config = ts.readConfigFile(resolve(root, "tsconfig.app.json"), ts.sys.readFile).config;
  const parsed = ts.parseJsonConfigFileContent(config, ts.sys, root);
  const host: ts.LanguageServiceHost = {
    getCompilationSettings: () => parsed.options,
    getScriptFileNames: () => [probe],
    getScriptVersion: () => "1",
    getScriptSnapshot: (name) => {
      if (name === probe) return ts.ScriptSnapshot.fromString(source);
      const text = ts.sys.readFile(name);
      return text === undefined ? undefined : ts.ScriptSnapshot.fromString(text);
    },
    getCurrentDirectory: () => root,
    getDefaultLibFileName: ts.getDefaultLibFilePath,
    fileExists: ts.sys.fileExists,
    readFile: ts.sys.readFile,
    readDirectory: ts.sys.readDirectory,
  };
  const service = ts.createLanguageService(host);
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

describe("old path of the client-side transactions hook", { timeout: 30_000 }, () => {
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

describe("old paths of the transaction detail components", { timeout: 30_000 }, () => {
  it("are the same components as the Elements exports", () => {
    expect(oldDetailComponents.DownloadButton).toBe(elements.DownloadButton);
    expect(oldDetailComponents.TransactionMessage).toBe(elements.TransactionMessage);
    expect(oldDetailComponents.TransactionMetadata).toBe(elements.TransactionMetadata);
    expect(oldDetail.BodyPreview).toBe(elements.BodyPreview);
    expect(oldDetail.ContentRenderer).toBe(elements.ContentRenderer);
  });

  it("do not re-export DownloadLink, which was never exported at the old path", () => {
    expect("DownloadLink" in oldDetailComponents).toBe(false);
    expect(typeof elements.DownloadLink).toBe("function");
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

describe("old interfaces of the transaction detail", { timeout: 30_000 }, () => {
  it("stay mergeable: an augmentation from the old path compiles", () => {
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

describe("the variant of the transactions list page", { timeout: 30_000 }, () => {
  const props = 'import type { TransactionsListPageProps } from "@msqd/lydia/Pages/Transactions/List";\n';

  it("is flagged as deprecated by TypeScript", () => {
    expect(deprecatedUses(`${props}declare const page: TransactionsListPageProps;\npage.variant;`)).not.toEqual([]);
  });

  it("leaves the other props of the page unflagged", () => {
    expect(deprecatedUses(`${props}declare const page: TransactionsListPageProps;\npage.transactions;`)).toEqual([]);
  });
});
