// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readWorkflow } from "./workflows.test-utils";

/**
 * A release or a scheduled run must not restore a cache a pull request could have written. These two workflows hold the
 * only caches: each line that writes one must be a line known to be gated, any other spelling fails. Not covered: another
 * workflow or action file; a cache input of another name, or one an action restores by itself; a name written with YAML
 * escapes, a `?` key or over several lines; a `run:` that sets `USE_CACHE` or calls the cache service.
 *
 * On a red test, read the line shown and its step. Not gated: gate it on its file's condition (`USE_CACHE` in
 * `run-tests.yml`, a push on `main` in the deploy). Gated on it and still red: the spelling is new. Add to `known`, under
 * the file, the whole line as indented: the `cache:` or `USE_CACHE` line shown or, for a `uses:` line, its step's `if:`.
 * A `uses:` line still red is new itself: widen `action`; if a case below then fails, that spelling is refused on
 * purpose, so undo and write the line as the others. A cache added or removed on purpose: update the count of its file.
 */
const gate = "        if: env.USE_CACHE == 'true'";
const input = (condition: string) => `          cache: \${{ ${condition} && 'pnpm' || '' }}`;
const useCache = `      USE_CACHE: \${{ github.event_name == 'pull_request' || (github.event_name == 'push' && github.ref == 'refs/heads/main') }}`;
const known = {
  "run-tests.yml": [useCache, gate, input("env.USE_CACHE == 'true'")],
  "deploy-storybook.yml": [input("github.event_name == 'push' && github.ref == 'refs/heads/main'")],
};

/** The lines that write a cache or `USE_CACHE`, and whether each is gated. */
function caches(source: string, file: keyof typeof known) {
  const lines = source.split("\n");
  const indent = (line: string) => line.search(/\S/);
  // A known line, with no deeper line after it to continue its value
  const is = (line: string, index: number) => {
    const next = lines.slice(index + 1).find((other) => !/^\s*(#|$)/.test(other));
    return known[file].includes(line) && lines[index] === line && indent(next ?? "") <= indent(line);
  };
  return lines.flatMap((line, index) => {
    if (!/actions\/cache|(?<![\w-])(use_)?cache["']?\s*:/i.test(line)) return [];
    // A step runs from a `-` line to the next: the condition of another step gates nothing
    const starts = lines.flatMap((other, at) => (/^\s*-(\s|$)/.test(other) ? [at] : []));
    const end = starts.find((at) => at > index) ?? lines.length;
    const start = starts.filter((at) => at <= index).pop() ?? 0;
    const gatedStep = lines.slice(start, end).some((other, at) => /^ {8}if:/.test(other) && is(other, start + at));
    const action = /^ {8}uses: actions\/cache(\/(restore|save))?@[\w.]+( +#.*)?$/.test(line);
    return [{ line: `${index + 1}: ${line.trim()}`, gated: action ? gatedStep : is(line, index) }];
  });
}

describe("the caches of the workflows", () => {
  it.each([
    ["run-tests.yml", 3],
    ["deploy-storybook.yml", 1],
  ] as const)("are all gated in %s", (file, count) => {
    const found = caches(readWorkflow(file), file);

    // The gate first: an ungated line added changes the count too
    const ungated = found.filter(({ gated }) => !gated);
    expect(ungated, "ungated cache lines, see the top of this file").toEqual([]);
    const lines = found.map(({ line }) => line).join("\n");
    expect(found, `a cache line added or removed, see the top of this file:\n${lines}\n`).toHaveLength(count);
  });

  /** Steps of one job, indented as in the workflows. */
  const steps = (...all: string[]) =>
    all.map((step) => `      - name: a step\n        ${step.replaceAll("\n", "\n        ")}\n`).join("");
  const cache = "uses: actions/cache@v6";
  const gated = gate.trim();
  const ungated = (source: string, file: keyof typeof known = "run-tests.yml") =>
    caches(source, file).filter((found) => !found.gated);

  it.each([
    ["a step without a condition", steps(cache)],
    ["the condition of the step before", steps(`${gated}\nrun: make`, cache)],
    ["a folded condition ending in a comment", steps(`if: >\n  always()\n# && env.USE_CACHE == 'true'\n${cache}`)],
    ["a condition after an expression", steps(`if: \${{ !cancelled() }} && env.USE_CACHE == 'true'\n${cache}`)],
    ["a condition in a block", steps(`if: |\n  \${{ env.USE_CACHE == 'true' }}\n${cache}`)],
    ["a condition that goes on", steps(`${gated}\n\n  || always()\n${cache}`)],
    ["a quoted action", steps(`${gated}\nuses: "actions/cache@v6"`)],
    ["a quoted key", steps(`${gated}\n"uses": actions/cache@v6`)],
    ["an action in other letters", steps(`${gated}\nuses: Actions/Cache@v6`)],
    ["a restore", steps("uses: actions/cache/restore@v6")],
    ["an action on the `-` line", "      - uses: actions/cache@v6\n"],
    ["a flow mapping", "      - { uses: actions/cache@v6 }\n"],
    ["a tab", steps(`${gated}\nuses:\tactions/cache@v6`)],
    ["CRLF line ends", steps(`${gated}\n${cache}`).replaceAll("\n", "\r\n")],
    ["a cache input", steps("with:\n  cache: pnpm")],
    ["a quoted cache input", steps(`with:\n  "Cache": 'true'`)],
    ["a cache input in a flow mapping", steps("with: { cache: pnpm }")],
    ["a space before the colon", steps("with:\n  cache : pnpm")],
    ["a step opened by a `-` alone", `${steps(`${gated}\nrun: make`)}      -\n        ${cache}\n`],
    ["a cache input that goes on", steps(`with:\n${input("env.USE_CACHE == 'true'").slice(8)}\n    || 'npm'`)],
    ["a known line that is no condition", steps(`${cache}\nwith:\n${input("env.USE_CACHE == 'true'").slice(8)}`)],
    ["another value of USE_CACHE", steps("env:\n  USE_CACHE: true")],
    ["the run-tests condition in the deploy", steps(`${gated}\n${cache}`), "deploy-storybook.yml"],
  ] as const)("finds %s", (_case, source, file?: keyof typeof known) => {
    expect(ungated(source, file)).toHaveLength(1);
  });

  it.each([
    ["the condition before the action", steps(`${gated}\n${cache}`)],
    ["the condition after the action", steps(`uses: actions/cache/save@v6\n${gated}`)],
  ])("lets through %s", (_case, source) => {
    expect(ungated(source)).toEqual([]);
  });
});
