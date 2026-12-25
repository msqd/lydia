import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { NOT_SHIPPED } from "../scripts/not-shipped";

const root = resolve(__dirname, "..");
const distPath = join(root, "dist");
const srcPath = join(root, "src");
const packageJson = JSON.parse(readFileSync(join(root, "package.json"), "utf-8"));

describe("Package manifest", () => {
  it("is the public scoped package", () => {
    expect(packageJson.name).toBe("@msqd/lydia");
    expect(packageJson.private).toBeUndefined();
    expect(packageJson.publishConfig).toEqual({ access: "public" });
  });

  it("points at its repository", () => {
    expect(packageJson.repository).toEqual({ type: "git", url: "git+https://github.com/msqd/lydia.git" });
    expect(packageJson.homepage).toBe("https://github.com/msqd/lydia#readme");
  });
});

/**
 * Beside NOT_SHIPPED, not derived from it: that rule decides which sources are entries and ends on a
 * script extension. Nothing of the kinds it names may be packed under any extension (a `.test.json`
 * fixture imported by a test becomes a shipped `A.test.json.js`, a source map is `A.test.js.map`).
 */
const NOT_PACKED = /\.(?:stories|test|test-d|bench|samples|test-utils)\.|(?:^|\/)Testing\.|(?:^|\/)__snapshots__\//;

describe("Not-packed rule", () => {
  it.each([
    "dist/A.test.json.js",
    "dist/A.stories.css",
    "dist/A.test.js.map",
    "dist/Testing.js.map",
    "dist/A.test.mjs",
    "dist/A.test.d.mts",
    "dist/__snapshots__/A.test.tsx.snap",
  ])("rejects %s", (path) => {
    expect(NOT_PACKED.test(path)).toBe(true);
  });

  it.each([
    "dist/index.js",
    "dist/css/theme.css",
    "dist/Components/Badges/Badge.js",
    "dist/Components/Badges/Badge.d.ts",
  ])("accepts %s", (path) => {
    expect(NOT_PACKED.test(path)).toBe(false);
  });

  it("covers everything NOT_SHIPPED does", () => {
    for (const path of ["A.test.js", "A.stories.tsx", "A.test-d.d.ts", "Testing.d.ts", "__snapshots__/A.snap"]) {
      expect(NOT_SHIPPED.test(path), path).toBe(true);
      expect(NOT_PACKED.test(path), path).toBe(true);
    }
  });
});

function collect(dir: string): string[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
}

describe.skipIf(!existsSync(distPath))("Published package (needs `pnpm build`)", () => {
  // The three tests below spawn a synchronous `pnpm pack` (up to 3.1 s under load), close to the default 5 s.
  it("packs no tests, stories, snapshots or source", { timeout: 30_000 }, () => {
    const packed = JSON.parse(execFileSync("pnpm", ["pack", "--dry-run", "--json"], { cwd: root }).toString());
    const paths: string[] = packed.files.map((file: { path: string }) => file.path);

    expect(paths.filter((path) => NOT_SHIPPED.test(path) || NOT_PACKED.test(path))).toEqual([]);
    expect(paths.filter((path) => path.startsWith("src/"))).toEqual([]);
    expect(paths).toContain("dist/index.js");
    expect(paths).toContain("dist/css/theme.css");
  });

  it("packs neither the bundler's node_modules nor its _virtual helpers", { timeout: 30_000 }, () => {
    const packed = JSON.parse(execFileSync("pnpm", ["pack", "--dry-run", "--json"], { cwd: root }).toString());
    const paths: string[] = packed.files.map((file: { path: string }) => file.path);

    expect(paths.filter((path) => /^dist\/(node_modules|_virtual)\//.test(path))).toEqual([]);
  });

  it("ships the notice crediting the vendored third-party material", { timeout: 30_000 }, () => {
    const packed = JSON.parse(execFileSync("pnpm", ["pack", "--dry-run", "--json"], { cwd: root }).toString());
    const paths: string[] = packed.files.map((file: { path: string }) => file.path);
    expect(paths).toContain("THIRD_PARTY_NOTICES.md");

    const notice = readFileSync(join(root, "THIRD_PARTY_NOTICES.md"), "utf-8");
    expect(notice).toMatch(/Heroicons/);
    expect(notice).toMatch(/Copyright \(c\) Tailwind Labs, Inc\./);
    expect(notice).toMatch(/Permission is hereby granted, free of charge/);
  });

  it("leaves the selection warning's development check to the consumer's build", () => {
    // Vite compiles `import.meta.env.DEV` to false in a library build; `process.env.NODE_ENV` stays as written.
    const hook = readFileSync(join(distPath, "Components", "Utilities", "useSelection.js"), "utf-8");

    expect(hook).toContain('process.env.NODE_ENV !== "production"');
    expect(hook).toContain("was undefined at the first render");
  });

  it("resolves every export target to a built file", () => {
    const missing = Object.entries(packageJson.exports as Record<string, string | Record<string, string>>).flatMap(
      ([key, entry]) =>
        Object.values(typeof entry === "string" ? { default: entry } : entry)
          .filter((target) => !existsSync(join(root, target)))
          .map((target) => `${key} -> ${target}`),
    );

    expect(missing).toEqual([]);
  });

  it("keeps every package-name import in the declarations resolvable through exports", () => {
    const keys = new Set(Object.keys(packageJson.exports));
    const unresolved: string[] = [];

    for (const file of collect(distPath).filter((file) => file.endsWith(".d.ts"))) {
      for (const [, specifier] of readFileSync(file, "utf-8").matchAll(
        /from ["']((?:@msqd\/)?lydia(?:\/[^"']*)?)["']/g,
      )) {
        const subpath = specifier!.replace(/^@msqd\/lydia/, "") || "";
        if (!specifier!.startsWith("@msqd/lydia") || !keys.has(subpath ? `.${subpath}` : ".")) {
          unresolved.push(`${file.slice(distPath.length + 1)}: ${specifier}`);
        }
      }
    }

    expect(unresolved).toEqual([]);
  });

  it("imports no stylesheet from a declaration, which a consumer without bundler types cannot resolve", () => {
    const importing = collect(distPath)
      .filter((file) => file.endsWith(".d.ts"))
      .filter((file) => /^\s*import\s+["'][^"']+\.css["']/m.test(readFileSync(file, "utf-8")))
      .map((file) => file.slice(distPath.length + 1));

    expect(importing).toEqual([]);
  });

  describe("import specifiers", () => {
    /** Read in the tests: a skipped suite still runs its body while collecting. */
    const importSpecifiers = () =>
      collect(distPath)
        .filter((file) => file.endsWith(".js"))
        .flatMap((file) =>
          [
            ...readFileSync(file, "utf-8").matchAll(
              /^(?:import|export)\b[^;"']*?\bfrom\s*["']([^"']+)["']|^import\s*["']([^"']+)["']|\bimport\(\s*["']([^"']+)["']\s*\)/gm,
            ),
          ].map(([, from, bare, dynamic]) => ({
            file: file.slice(distPath.length + 1),
            specifier: (from ?? bare ?? dynamic)!,
          })),
        );
    const declared = new Set([
      ...Object.keys(packageJson.dependencies ?? {}),
      ...Object.keys(packageJson.peerDependencies ?? {}),
    ]);

    it("has none that leaks a build machine path", () => {
      const specifiers = importSpecifiers();
      expect(specifiers.length).toBeGreaterThan(0);
      expect(specifiers.filter(({ specifier }) => specifier.startsWith("/") || /node_modules/.test(specifier))).toEqual(
        [],
      );
    });

    it("only reaches relative files or declared dependencies", () => {
      const specifiers = importSpecifiers();
      const undeclared = specifiers.filter(({ specifier }) => {
        if (specifier.startsWith(".") || specifier.startsWith("node:")) return false;
        const [scope, name] = specifier.split("/");
        return !declared.has(scope!.startsWith("@") ? `${scope}/${name}` : scope!);
      });

      expect(undeclared).toEqual([]);
    });

    it("gives dependencies without an exports map a subpath Node ESM resolves", () => {
      const specifiers = importSpecifiers();
      const extensionless = specifiers.filter(({ specifier }) => {
        const [scope, name, ...rest] = specifier.split("/");
        const dependency = scope!.startsWith("@") ? `${scope}/${name}` : scope!;
        const subpath = scope!.startsWith("@") ? rest : [name, ...rest].filter(Boolean);
        if (!declared.has(dependency) || subpath.length === 0) return false;
        const manifest = JSON.parse(readFileSync(join(root, "node_modules", dependency, "package.json"), "utf-8"));
        return !manifest.exports && !/\.[cm]?js(on)?$/.test(specifier);
      });

      expect(extensionless).toEqual([]);
    });
  });

  describe("source maps", () => {
    const scripts = () => collect(distPath).filter((file) => file.endsWith(".js"));
    const maps = () => scripts().map((file) => ({ file, map: JSON.parse(readFileSync(`${file}.map`, "utf-8")) }));

    it("sit next to every shipped script, and are referenced by it", () => {
      expect(scripts().length).toBeGreaterThan(0);
      for (const file of scripts()) {
        expect(existsSync(`${file}.map`), file).toBe(true);
        expect(readFileSync(file, "utf-8"), file).toContain(`//# sourceMappingURL=${basename(file)}.map`);
      }
    });

    it("embed their sources, as no src/ is shipped", () => {
      for (const { file, map } of maps()) {
        expect(map.sourcesContent, file).toHaveLength(map.sources.length);
        expect(
          map.sourcesContent.every((content: unknown) => typeof content === "string" && content !== ""),
          file,
        ).toBe(true);
      }
    });

    it("name their sources by `lydia://src/<file>` URL, each an existing file under src/", () => {
      const sources = maps().flatMap(({ map }) => map.sources as string[]);
      const prefix = "lydia://src/";

      expect(sources.length).toBeGreaterThan(0);
      expect(sources.filter((source) => !source.startsWith(prefix))).toEqual([]);
      expect(
        sources.filter((source) => {
          const file = source.slice(prefix.length);
          const path = resolve(srcPath, file);
          return file.includes("..") || file.includes("\0") || !path.startsWith(`${srcPath}/`) || !existsSync(path);
        }),
      ).toEqual([]);
    });
  });

  describe("CSS sources", () => {
    const css = (name: string) => readFileSync(join(distPath, "css", name), "utf-8");

    it("exports the theme and the component styles", () => {
      expect(packageJson.exports["./theme.css"]).toBe("./dist/css/theme.css");
      expect(packageJson.exports["./components.css"]).toBe("./dist/css/components.css");
    });

    it("keeps Tailwind out of the theme, so a consumer's build has a single copy", () => {
      expect(css("theme.css")).not.toMatch(/@import\s+["']tailwindcss["']/);
      expect(css("theme.css")).toContain("@theme");
    });

    it("loads the fonts from the package, with their licence", () => {
      const urls = [...css("theme.css").matchAll(/url\(["']([^"']+)["']\)/g)].map(([, url]) => url);

      expect(urls).toHaveLength(4);
      for (const url of urls) {
        expect(url, url).toMatch(/^\.\.?\//);
        expect(existsSync(join(distPath, "css", url!)), url).toBe(true);
      }
      expect(existsSync(join(distPath, "css", "fonts", "OFL.txt"))).toBe(true);
    });

    it("makes Tailwind scan the compiled components without a consumer-side path", () => {
      const sources = [...css("components.css").matchAll(/@source\s+["']([^"']+)["']/g)].map(([, path]) => path);

      expect(sources).toEqual(["../**/*.js"]);
      expect(existsSync(join(distPath, "Components", "Badges", "Badge.js"))).toBe(true);
    });

    it("needs no Tailwind to compile component styles, so no second copy is pulled in", () => {
      const sources = collect(join(distPath, "css")).filter((file) => file.endsWith(".css"));

      expect(sources.length).toBeGreaterThan(2);
      for (const file of sources) {
        const content = readFileSync(file, "utf-8");
        expect(content, file).not.toMatch(/@import\s+["'][^"']*(main\.css|tailwindcss)["']/);
        expect(content, file).not.toMatch(/@apply|@reference/);
      }
    });
  });
});
