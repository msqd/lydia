import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/** The README states the floor, and the build config cannot link to it: this keeps the two in step. */
const read = (file: string) => readFileSync(resolve(__dirname, "..", file), "utf-8");

describe("browser floor", () => {
  it("is the one the library build lowers syntax to", () => {
    const stated = /Chrome and Edge ([\d.]+), Safari ([\d.]+) and Firefox ([\d.]+)/.exec(read("README.md"));
    const [, chrome, safari, firefox] = stated ?? [];
    const target = /^\s*target: (\[[^\]]*\]),/m.exec(read("vite.config.ts"))?.[1];

    expect(stated).not.toBeNull();
    expect(JSON.parse(target ?? "[]")).toEqual([
      `chrome${chrome}`,
      `edge${chrome}`,
      `safari${safari}`,
      `firefox${firefox}`,
    ]);
  });
});
