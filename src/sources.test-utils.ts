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

/** The string or template an expression starts with: `"a/" + b`, `("a") as string`. */
const firstText = (node: ts.Node | undefined): ts.StringLiteralLike | ts.TemplateExpression | undefined => {
  if (!node || ts.isStringLiteralLike(node) || ts.isTemplateExpression(node)) return node;
  return firstText(ts.forEachChild(node, (child) => child));
};

/** `import(…)` or `require(…)`. */
const isImportCall = ({ expression }: ts.CallExpression) =>
  expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(expression) && expression.text === "require");

/**
 * The specifiers `source` imports, in source order: static, side-effect, type, re-export, dynamic, `require` and module
 * augmentation. Read from TypeScript's syntax tree: text in a comment, a string, JSX text or a regular expression is none
 * of them, while an expression between braces in JSX is code. A computed specifier is read as the text it starts with,
 * and names nothing when it does not start with text. `fileName` tells TypeScript from TSX.
 */
export function importsIn(source: string, fileName = "source.tsx"): string[] {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest);
  const specifierOf = (node: ts.Node): ts.Node | undefined => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return node.moduleSpecifier;
    if (ts.isExternalModuleReference(node)) return node.expression;
    if (ts.isCallExpression(node) && isImportCall(node)) return node.arguments[0];
    if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) return node.argument.literal;
    // `declare module "x"` augments "x" in a module; in a script it declares it, which imports nothing.
    if (ts.isModuleDeclaration(node) && ts.isExternalModule(file)) return node.name;
    return undefined;
  };
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    const text = firstText(specifierOf(node));
    if (text && ts.isStringLiteralLike(text)) found.push(text.text);
    // A template keeps its substitutions as written. One that starts with a substitution names nothing.
    else if (text?.head.text) found.push(text.getText(file).slice(1, -1));
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

/** Whether `dist/` is on disk. */
export const isBuilt = existsSync(resolve(srcRoot, "../dist"));

/** A suite that reads `dist/`: it skips without a build, and its title says why. */
export const describeBuilt = (name: string, suite: () => void) =>
  describe.skipIf(!isBuilt)(`${name} (needs \`pnpm build\`)`, suite);
