import { resolve } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { useClientSideTransactions as elementsHook } from "./Elements/Transactions";
import { useClientSideTransactions as rootHook } from "./index";
import { useClientSideTransactions as oldPathHook } from "./Pages/Transactions/List";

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
