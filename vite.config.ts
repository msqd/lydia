import { globSync, readFileSync } from "node:fs";
import { basename, dirname, extname, resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { NOT_SHIPPED } from "./scripts/not-shipped";

/**
 * Generates appropriate asset filenames for the component library build.
 *
 * CSS assets:
 * - Uses predictable names without hashes for easy consumer imports
 * - Places all CSS files in 'styles/' directory for organization
 * - Special handling for main.css to maintain consistency
 *
 * Other assets (fonts, images, etc.):
 * - Uses hashed filenames for cache busting
 * - Places in 'assets/' directory with original extension
 *
 * @param assetInfo - Rollup asset information object
 * @returns Formatted asset filename with appropriate directory structure
 */
function generateAssetFilename(assetInfo: { name?: string }): string {
  // Handle CSS files - predictable names for consumer imports
  if (assetInfo.name?.endsWith(".css")) {
    // Special case for main stylesheet to maintain naming consistency
    if (assetInfo.name.includes("main")) {
      return "styles/main.css";
    }
    // All other CSS files use their original name in styles directory
    return `styles/[name].css`;
  }

  // Handle other assets (fonts, images, etc.) - use hash for cache busting
  return "assets/[name]-[hash][extname]";
}

/**
 * Rewrites a source path, relative to its map, to the absolute URL `lydia://src/<file>`: a relative one is resolved
 * against the map by every tool, and a path outside `src/` is left as is, for the package test to reject.
 */
function sourceUrl(source: string): string {
  return source.replace(/^(\.\.\/)+src\//, "lydia://src/");
}

const packageJson = JSON.parse(readFileSync(resolve(import.meta.dirname, "package.json"), "utf-8"));

/**
 * Every runtime and peer dependency, and each of its subpaths, stays an import of the published
 * files. Matching resolved paths instead (e.g. /node_modules/) would emit build-machine absolute paths.
 */
const externalDependencies = [
  ...Object.keys(packageJson.dependencies ?? {}),
  ...Object.keys(packageJson.peerDependencies ?? {}),
].flatMap((name) => [name, new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}/`)]);

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Vite 7 defaults to "none", which drops the Tailwind and Prism licence banners from the minified stylesheet.
  esbuild: { legalComments: "inline" },
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./src"),
      // Self-referencing: @msqd/lydia/* resolves to src/* for internal imports
      "@msqd/lydia": resolve(import.meta.dirname, "./src"),
    },
  },
  build: {
    // The browser floor the README states: syntax newer than it is lowered. Regular expression modifiers (`(?i:…)`) and
    // duplicate named groups are not: tsc and esbuild let them through as written, so the floor does not catch them.
    target: ["chrome111", "edge111", "safari16.4", "firefox128"],
    lib: {
      entry: resolve(import.meta.dirname, "src/index.ts"),
      formats: ["es"],
    },
    cssCodeSplit: true, // Enable CSS code splitting for component library
    emptyOutDir: false, // Keep the .d.ts files already written to dist
    rollupOptions: {
      // Make sure to externalize dependencies that shouldn't be bundled
      external: externalDependencies,

      // Generates multiple entry points for each component
      input: {
        index: "./src/index.ts",
        styles: "./src/styles.css",
        ...Object.fromEntries(
          globSync("src/{Components,Elements,Pages,Models,Services,Config,Hooks}/**/*.{ts,tsx}")
            .filter((file) => !NOT_SHIPPED.test(file))
            .map((file) => {
              const name = basename(file, extname(file));
              const dir = dirname(file).replace("src/", "");
              return [
                // This will be the output filename - generating a structure like Components/Badges/Badge.js
                `${dir}/${name}`,
                // This is the source file path
                file,
              ];
            }),
        ),
      },

      output: {
        // Preserve the directory structure in the output
        entryFileNames: "[name].js",
        chunkFileNames: "chunks/[name]-[hash].js",
        // Use extracted function for asset filename generation
        assetFileNames: generateAssetFilename,
        // Ensure each file has its own export
        preserveModules: true,
        preserveModulesRoot: "src",
        // Publish sources as absolute `lydia://` URLs: a relative path would climb out of `dist` into a `src/` that is not shipped.
        sourcemapPathTransform: (source) => sourceUrl(source),
      },
    },
    outDir: "dist",
    // Maps embed their sources, as `src/` is not shipped.
    sourcemap: true,
  },
});
