import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { compile } from "./compile.test-utils";

/**
 * The guide quotes its example from `integration-guide.test-d.ts`, which `pnpm types` compiles, and the error the
 * compiler reports on it: both are held to the real ones.
 */

const guide = readFileSync(resolve(__dirname, "..", "docs", "integration.md"), "utf-8");
const example = readFileSync(resolve(__dirname, "integration-guide.test-d.ts"), "utf-8");

// Each compile takes seconds under coverage.
describe("the consumer guide", { timeout: 30_000 }, () => {
  it("quotes the compiled example word for word", () => {
    expect(guide.match(/^```ts\n(\/\/ toTransaction\.ts\n[\s\S]*?)^```$/m)?.[1]).toBe(example);
  });

  it("quotes the error the compiler reports on a field left under another name", () => {
    const line = "httpResponseStatusCode: status_code,";
    expect(example).toContain(line);

    const errors = compile("guide-probe.ts", example.replace(line, "statusCode: status_code,"));

    // The guide cuts the printed type of the mapper's result, whose field order depends on the compiler.
    expect(errors.map((error) => error.replace(/'\{ [^']* \}'/g, "'{ … }'"))).toEqual([
      guide.match(/^```text\n(error TS2344: [\s\S]*?)\n```$/m)?.[1],
    ]);
  });

  it("quotes the words of the error on several missing fields", () => {
    const absent = "ReturnType<typeof toTransaction>, Absent>";
    expect(example).toContain(absent);

    const errors = compile("guide-probe.ts", example.replace(absent, "ReturnType<typeof toTransaction>>"));

    // `Absent` is left unused, which the compiler reports too.
    const missing = errors.find((error) => error.startsWith("error TS2344"));
    const [, words, count] = guide.match(/it reads\s+`([^`]+)`\s+and\s+may end with a count, such as `([^`]+)`/) ?? [];
    expect(missing).toContain(words);
    expect(missing).toContain(count);
  });
});
