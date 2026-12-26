// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { job, readWorkflow } from "./workflows.test-utils";

/** Which Vite consumers are told to use and are tested on, and when the newest versions are tried. */
const read = (path: string) => readFileSync(resolve(__dirname, "..", path), "utf8");

describe("the supported Vite major", () => {
  const major = /"vite": "\^(\d+)\./.exec(read("test/consumer/package.json"))?.[1];

  it("is the one the guide names, as the only supported one", () => {
    const row = /^\| A bundler \| (.+?) \| (.+) \|$/m.exec(read("docs/integration.md"));

    expect(row?.[1]).toBe(`Vite ${major}`);
    expect(row?.[2]).toContain("Only the latest Vite major is supported.");
  });

  it("is the one the consumer fixture's lockfile installs", () => {
    const locked = [...read("test/consumer/pnpm-lock.yaml").matchAll(/^ {2}vite@(\d+)\./gm)].map(([, found]) => found);

    expect(major).toBe("8");
    expect(new Set(locked)).toEqual(new Set([major]));
  });
});

describe("the check on the newest ranges", () => {
  const gates = readWorkflow("run-tests.yml");
  const weekly = readWorkflow("weekly.yml");
  /** The block of a trigger of a workflow, the lines indented under it. */
  const trigger = (workflow: string, name: string) =>
    new RegExp(`^ {2}${name}:\\n((?: {4}.*\\n)*)`, "m").exec(workflow)?.[1];

  it("runs only when a caller asks for it, whatever the event", () => {
    expect(job(gates, "consumer-latest")).toMatch(/^ {4}if: inputs\.consumer-latest$/m);
    expect(trigger(gates, "workflow_call")).toMatch(/^ {6}consumer-latest:\n(?: {8}.*\n)*? {8}default: false\n/m);
    expect(trigger(gates, "workflow_dispatch")).not.toContain("consumer-latest");
  });

  it("is asked for by the weekly run alone, scheduled or started by hand", () => {
    const callers = readdirSync(resolve(__dirname, "../.github/workflows")).filter((name) =>
      /^ +consumer-latest: true$/m.test(readWorkflow(name)),
    );

    expect(callers).toEqual(["weekly.yml"]);
    expect(job(weekly, "tests")).toMatch(/^ {4}with:\n {6}consumer-latest: true$/m);
    expect(trigger(weekly, "schedule")).toBeDefined();
    expect(trigger(weekly, "workflow_dispatch")).toBeDefined();
  });

  it.each([
    ["schedule", true],
    ["workflow_dispatch", false],
  ])("reports a failure of a %s run with an issue: %s", (event, reported) => {
    const condition = /^ {4}if: (.+)$/m.exec(job(weekly, "report"))?.[1];
    const evaluate = new Function("failure", "github", `return ${condition};`);

    expect(evaluate(() => true, { event_name: event })).toBe(reported);
    expect(evaluate(() => false, { event_name: event })).toBe(false);
  });
});
