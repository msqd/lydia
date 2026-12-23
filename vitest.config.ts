import { resolve } from "node:path";
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import tsconfigBuild from "./tsconfig.build.json" with { type: "json" };

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./src"),
      // Self-referencing: @msqd/lydia/* resolves to src/* so tests run against source without a
      // prior `pnpm build` (mirrors the alias in vite.config.ts).
      "@msqd/lydia": resolve(import.meta.dirname, "./src"),
      // Use ESM versions for browser compatibility
      "echarts-for-react/lib/core": "echarts-for-react/esm/core",
      "fast-deep-equal": "fast-deep-equal/es6",
    },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          environment: "jsdom",
          globals: true,
          restoreMocks: true,
          unstubGlobals: true,
          include: ["src/**/*.test.{ts,tsx}", ".storybook/**/*.test.{ts,tsx}", "vitest.*.test.ts"],
          exclude: ["**/*.stories.{ts,tsx}"],
          setupFiles: ["./vitest.setup.ts"],
          benchmark: { include: ["src/**/*.bench.ts"] },
        },
      },
      {
        extends: true,
        plugins: [storybookTest({ configDir: ".storybook" })],
        test: {
          name: "storybook",
          browser: {
            enabled: true,
            provider: playwright(),
            headless: true,
            instances: [{ browser: "chromium" }],
          },
          setupFiles: [".storybook/vitest.setup.ts"],
        },
      },
    ],
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      include: ["src/**/*.{ts,tsx}"],
      // Not shipped, not measured: package-exports.test.ts keeps this list in step with NOT_SHIPPED
      exclude: tsconfigBuild.exclude,
      // The measured levels, rounded down. A scoped run does not reach them.
      thresholds: {
        "src/Models/**": { lines: 99, branches: 97, functions: 98, statements: 99 },
        "src/Components/Formatter/**": { lines: 97, branches: 96, functions: 100, statements: 96 },
      },
    },
  },
});
