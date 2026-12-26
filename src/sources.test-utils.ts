import { existsSync, readdirSync } from "node:fs";
import { resolve, sep } from "node:path";
import ts from "typescript6";
import { describe } from "vitest";
import { NOT_SHIPPED } from "../scripts/not-shipped";

/** What the suites that check the tree of `src/`, or the build of it, have in common. */

export const srcRoot = resolve(__dirname);

/** Every script under `src/`, relative to it with `/` separators, snapshots excepted. */
export const sources = (): string[] =>
  (readdirSync(srcRoot, { recursive: true }) as string[])
    .map((file) => file.split(sep).join("/"))
    .filter((file) => /\.[cm]?tsx?$/.test(file) && !file.split("/").includes("__snapshots__"));

/** The `sources` the package ships. */
export const shippedSources = (): string[] => sources().filter((file) => !NOT_SHIPPED.test(file));

/**
 * What `ts.preProcessFile` skips: `export * as name from`, a dynamic import of a template with a substitution, and
 * whatever follows the text its scanner loses track on (a backtick in JSX text, a quote in a regular expression).
 * The syntax tree has them all.
 */
function specifierNodes(source: string, fileName: string): [number, string][] {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest);
  const found: [number, string][] = [];
  const add = (node: ts.Node | undefined) => {
    if (node && (ts.isStringLiteralLike(node) || ts.isTemplateExpression(node))) {
      found.push([node.getStart(file), node.getText(file).slice(1, -1)]);
    }
  };
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) add(node.moduleSpecifier);
    else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) add(node.arguments[0]);
    else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) add(node.argument.literal);
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

/**
 * The specifiers `source` imports, in source order: static, side-effect, type, re-export, dynamic and `require`. Text
 * in a comment or a string is none of them. `fileName` tells TypeScript from TSX.
 */
export function importsIn(source: string, fileName = "source.tsx"): string[] {
  // Keyed by the position of the specifier, so that what both readings find is listed once.
  const found = new Map([
    ...specifierNodes(source, fileName),
    ...ts.preProcessFile(source, true, true).importedFiles.map(({ pos, fileName }) => [pos, fileName] as const),
  ]);
  return [...found].sort(([a], [b]) => a - b).map(([, specifier]) => specifier);
}

/** Whether `dist/` is on disk. */
export const isBuilt = existsSync(resolve(srcRoot, "../dist"));

/** A suite that reads `dist/`: it skips without a build, and its title says why. */
export const describeBuilt = (name: string, suite: () => void) =>
  describe.skipIf(!isBuilt)(`${name} (needs \`pnpm build\`)`, suite);
