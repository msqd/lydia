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
    ["an import of a require", 'import x = require("x");'],
    ["an augmentation, in a module", 'export {};\ndeclare module "x" {}'],
  ])("reads %s", (_form, source) => {
    expect(importsIn(source)).toEqual(["x"]);
  });

  it("reads a dynamic import with a substitution, as written", () => {
    // biome-ignore lint/suspicious/noTemplateCurlyInString: the string is source code under test, a dynamic import
    expect(importsIn("const m = await import(`../Badges/${name}`);")).toEqual(["../Badges/${name}"]);
  });

  // A dynamic import of a computed specifier: what it starts with tells where it lands.
  // biome-ignore-start lint/suspicious/noTemplateCurlyInString: the strings are source code under test
  it.each([
    ['import("../a/" + name)', "../a/"],
    ["import(`../a/${name}` + ext)", "../a/${name}"],
    ["import(`../a/${name}.ts` as string)", "../a/${name}.ts"],
    ['import(("../a/" + name) as string)', "../a/"],
    ['import("../a/".concat(name))', "../a/"],
  ])("reads the first text of %s", (source, specifier) => {
    expect(importsIn(source)).toEqual([specifier]);
  });

  it.each([
    ["a template that starts with a substitution", "import(`${base}/x.js`);"],
    ["a variable", 'import(base + "/x.js");'],
  ])("names nothing for a dynamic import of %s", (_form, source) => {
    expect(importsIn(source)).toEqual([]);
  });
  // biome-ignore-end lint/suspicious/noTemplateCurlyInString: the strings are source code under test

  // Text that a scan of tokens loses track on: what follows is still read.
  it.each([
    ["a backtick in JSX text", 'const a = <p>a ` b</p>;\nconst m = () => import("x");'],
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
    ["an import statement in JSX text", 'const a = <p>import a from "x"</p>;'],
    ["a dynamic import in JSX text", 'const a = <p>use import("x") here</p>;'],
    ["a string after a quote in a regular expression", `const r = /"/; const s = "; import('x')";`],
    ["the require of an object", 'loader.require("x");'],
    ["a call of another function", 'load("x");'],
    ["a module declared by a script", 'declare module "x" {}'],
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
