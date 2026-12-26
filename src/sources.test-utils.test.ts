import { describe, expect, it } from "vitest";
import { NOT_SHIPPED } from "../scripts/not-shipped";
import { importsIn, shippedSources, sources } from "./sources.test-utils";

describe("sources", () => {
  it("lists every script under src/, relative to it, snapshots excepted", () => {
    expect(sources()).toEqual(
      expect.arrayContaining(["index.ts", "vite-env.d.ts", "Models/Http/headers.ts", "Models/Http/headers.test.ts"]),
    );
    expect(sources().filter((file) => !/\.[cm]?tsx?$/.test(file) || file.includes("__snapshots__"))).toEqual([]);
  });

  it("ships all of them but what the not-shipped rule names", () => {
    expect(shippedSources()).toEqual(sources().filter((file) => !NOT_SHIPPED.test(file)));
    expect(shippedSources()).toContain("Models/Http/headers.ts");
    expect(shippedSources()).not.toContain("Models/Http/headers.test.ts");
    expect(shippedSources()).not.toContain("sources.test-utils.ts");
  });
});

describe("importsIn", () => {
  it.each([
    ["a default import", 'import a from "x";'],
    ["a multi-line import", 'import {\n  a,\n  b,\n} from "x";'],
    ["a type import", 'import type { A } from "x";'],
    ["a side-effect import", 'import "x";'],
    ["a re-export", 'export * from "x";'],
    ["a named re-export", 'export { a } from "x";'],
    ["a namespace re-export", 'export * as a from "x";'],
    ["a dynamic import", 'const m = await import("x");'],
    ["a dynamic import of a template", "const m = await import(`x`);"],
    ["an import type", 'type A = import("x").A;'],
    ["a require", 'const x = require("x");'],
  ])("reads %s", (_form, source) => {
    expect(importsIn(source)).toEqual(["x"]);
  });

  it("reads a dynamic import with a substitution, as written", () => {
    // biome-ignore lint/suspicious/noTemplateCurlyInString: the string is source code under test, a dynamic import
    expect(importsIn("const m = await import(`../Badges/${name}`);")).toEqual(["../Badges/${name}"]);
  });

  // Text that the scanner of `ts.preProcessFile` loses track on: what follows is still read.
  it.each([
    ["a backtick in JSX text", 'const a = <p>a ` b</p>;\nconst m = () => import("x");'],
    ["a quote in a regular expression", 'const r = /["\'`]/g;\nconst m = () => import("x");'],
    ["a URL in JSX text", 'const a = <p>http://a.b {import("x")}</p>;'],
    ["a re-export after a backtick in JSX text", 'const a = <p>a ` b</p>;\nexport * from "x";'],
  ])("reads an import after %s", (_text, source) => {
    expect(importsIn(source)).toEqual(["x"]);
  });

  it.each([
    ["a line comment", '// import a from "x";'],
    ["a block comment", '/* export * from "x"; import("x") */'],
    ["a string", `const s = 'import a from "x"';`],
    ["a template", 'const s = `\nimport "x";\n`;'],
  ])("finds no import in %s", (_text, source) => {
    expect(importsIn(source)).toEqual([]);
  });

  it("lists every import in source order, a repeated one each time", () => {
    expect(importsIn('import "b";\nexport * as c from "c";\nimport "a";\nimport("b");')).toEqual(["b", "c", "a", "b"]);
  });

  it("reads a .ts file as TypeScript, not as TSX", () => {
    const source = 'const f = <T>(value: T) => value;\nconst m = () => import("x");';
    expect(importsIn(source, "a.ts")).toEqual(["x"]);
  });
});
