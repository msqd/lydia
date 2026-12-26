// @vitest-environment node
import { describe, expect, it } from "vitest";
import { parseYaml, readWorkflow, type Yaml } from "./workflows.test-utils";

/**
 * A release or a scheduled run must not restore a cache a pull request could have written. In the two workflows such a
 * run goes through, every `actions/cache` step and every `cache:` input must be off outside the workflow's condition.
 *
 * Not covered: another workflow file; a step moved to a local composite action or to another called workflow; a cache an
 * action restores by itself, without a `cache:` input, or under an input of another name; a `run:` that writes
 * `USE_CACHE` to `$GITHUB_ENV` or calls the cache service.
 */

/** The terms of each workflow's condition, all of which must hold for a cache to be on. */
const conditions = {
  "run-tests.yml": ["env.USE_CACHE == 'true'"],
  "deploy-storybook.yml": ["github.event_name == 'push'", "github.ref == 'refs/heads/main'"],
};

/** What `env.USE_CACHE` stands for: true on a pull request and on a push to `main` only. */
const useCache =
  // biome-ignore lint/suspicious/noTemplateCurlyInString: a GitHub expression, as written in the workflow
  "${{ github.event_name == 'pull_request' || (github.event_name == 'push' && github.ref == 'refs/heads/main') }}";

/** Splits an expression on an operator, outside quotes and parentheses. */
function split(expression: string, operator: "&&" | "||"): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (const match of expression.matchAll(/'(?:[^']|'')*'|[()]|&&|\|\|/g)) {
    if (match[0] === "(") depth++;
    else if (match[0] === ")") depth--;
    else if (match[0] === operator && depth === 0) {
      parts.push(expression.slice(start, match.index));
      start = match.index + operator.length;
    }
  }
  return [...parts, expression.slice(start)].map((part) => part.trim());
}

/** Whether every way for an expression to be neither `false` nor `''` requires the condition. */
function needs(expression: string, condition: string[]): boolean {
  return split(expression, "||").every((alternative) => {
    const terms = split(alternative, "&&");
    return ["false", "''"].includes(alternative) || condition.every((term) => terms.includes(term));
  });
}

/** The expression of a value that is one `${{ }}` as a whole. */
const expressionOf = (value: string) => /^\$\{\{((?:(?!\$\{\{|\}\})[\s\S])*)\}\}$/.exec(value)?.[1]?.trim();

const mapping = (value: Yaml | undefined) => (typeof value === "object" && !Array.isArray(value) ? value : {});
const text = (value: Yaml | undefined) => (typeof value === "string" ? value : JSON.stringify(value ?? ""));

/**
 * The cache steps and `cache:` inputs of a workflow, and whether each is off unless the condition holds; also each
 * `env.USE_CACHE` that means something else than the condition.
 */
function caches(workflow: string, condition: string[]) {
  const found: { where: string; gated: boolean }[] = [];
  const root = mapping(parseYaml(workflow));

  function environment(where: string, env: Yaml | undefined) {
    for (const [name, value] of Object.entries(mapping(env))) {
      if (name.toUpperCase() === "USE_CACHE" && value !== useCache) {
        found.push({ where: `${where}: env ${name}`, gated: false });
      }
    }
  }

  /** A step, or a job, which can pass inputs to a called workflow. */
  function step(where: string, { uses, if: when = "", with: inputs, env }: { [key: string]: Yaml }) {
    environment(where, env);
    const guard = text(when);
    const gated = needs(expressionOf(guard) ?? guard, condition);
    if (/^actions\/cache(\/(restore|save))?@/i.test(text(uses))) found.push({ where: `${where}: uses`, gated });
    // Input names are not case-sensitive
    for (const [name, value] of Object.entries(mapping(inputs))) {
      if (name.toLowerCase() !== "cache") continue;
      const input = text(value);
      const expression = expressionOf(input);
      const off = ["", "false"].includes(input) || (expression !== undefined && needs(expression, condition));
      found.push({ where: `${where}: ${name}`, gated: gated || off });
    }
  }

  environment("workflow", root.env);
  const jobs = Object.entries(mapping(root.jobs));
  if (!jobs.length) throw new Error("No job read");
  for (const [id, job] of jobs) {
    step(id, mapping(job));
    const { steps = [] } = mapping(job);
    if (!Array.isArray(steps)) throw new Error(`The steps of ${id} are not a list`);
    for (const [index, item] of steps.entries()) {
      if (typeof item === "string" || Array.isArray(item)) throw new Error(`A step of ${id} is not a mapping`);
      const { name, uses } = item;
      step(`${id} / ${text(name || uses || String(index))}`, item);
    }
  }
  return found;
}

describe("the caches of the workflows a release runs", () => {
  it.each<[keyof typeof conditions, string[]]>([
    ["run-tests.yml", ["test / Set up Node.js: cache", "test / Cache Playwright browsers: uses"]],
    ["deploy-storybook.yml", ["build / Set up Node.js for the builds: cache"]],
  ])("are all off outside the condition in %s", (file, known) => {
    const found = caches(readWorkflow(file), conditions[file]);

    // Guards the reading itself: a guard that reads no step passes
    expect(found.map(({ where }) => where)).toEqual(expect.arrayContaining(known));
    expect(found.filter(({ gated }) => !gated)).toEqual([]);
  });
});

describe("the guard of the caches", () => {
  const gate = "env.USE_CACHE == 'true'";
  const cache = "actions/cache@55cc8345863c7cc4c66a329aec7e433d2d1c52a9 # v6.1.0";
  const setup = "actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce";

  /** A workflow of one job with these steps, each written as the lines of a list item. */
  const workflow = (...steps: string[]) =>
    `jobs:\n  test:\n    steps:\n${steps.map((step) => `      - ${step.replaceAll("\n", "\n        ")}\n`).join("")}`;
  const ungated = (source: string, condition = conditions["run-tests.yml"]) =>
    caches(source, condition).filter(({ gated }) => !gated);

  it.each([
    ["a cache step", `uses: ${cache}`],
    ["a quoted action", `uses: "actions/cache@v6"`],
    ["a single-quoted key and action", `'uses': 'actions/cache@v6'`],
    ["a restore", `uses: actions/cache/restore@v6`],
    ["a save", `uses: actions/cache/save@v6`],
    ["an action in other letters", `uses: Actions/Cache@v6`],
    ["inputs written before the action", `with:\n  path: a\n  key: b\nuses: ${cache}`],
    ["another condition", `if: runner.os == 'Linux'\nuses: ${cache}`],
    ["a way around the condition", `if: ${gate} || always()\nuses: ${cache}`],
    ["a way around in a block with a commented header", `if: >- # why\n  ${gate}\n  || always()\nuses: ${cache}`],
    ["a folded way around the condition", `if: >-\n  ${gate}\n  || always()\nuses: ${cache}`],
    ["a negated condition", `if: \${{ !(${gate}) }}\nuses: ${cache}`],
    ["a condition GitHub reads as text", `if: \${{ ${gate} }} && \${{ true }}\nuses: ${cache}`],
    ["a condition in a comment", `uses: ${cache} # if: ${gate}`],
    ["a cache input", `uses: ${setup}\nwith:\n  cache: pnpm`],
    ["a quoted cache input of any action", `uses: some/action@v1\nwith:\n  "Cache": 'true'`],
    ["a cache input before the action", `with:\n  cache: pnpm\nuses: ${setup}`],
    ["a cache input on an expression", `uses: ${setup}\nwith:\n  cache: \${{ 'pnpm' }}`],
    [
      "a cache input with a way around the condition",
      `uses: ${setup}\nwith:\n  cache: \${{ ${gate} && 'pnpm' || 'npm' }}`,
    ],
    ["another value of USE_CACHE", `run: make\nenv:\n  USE_CACHE: true`],
  ])("finds %s", (_case, step) => {
    expect(ungated(workflow("run: make", step))).toHaveLength(1);
  });

  it.each([
    ["the condition", `if: ${gate}\nuses: ${cache}`],
    ["the condition after the action, in braces", `uses: ${cache}\nif: \${{ ${gate} }}`],
    ["a narrower condition", `if: ${gate} && (runner.os == 'Linux' || always())\nuses: ${cache}`],
    ["a cache input on the condition", `uses: ${setup}\nwith:\n  cache: \${{ ${gate} && 'pnpm' || '' }}`],
    ["a cache input that is the condition", `uses: ${setup}\nwith:\n  cache: \${{ ${gate} }}`],
    ["a cache input under the step's condition", `if: ${gate}\nuses: ${setup}\nwith:\n  cache: pnpm`],
    ["a cache input turned off", `uses: ${setup}\nwith:\n  cache: false`],
    ["an empty cache input", `uses: ${setup}\nwith:\n  cache: ''`],
    ["an input of another name", `uses: ${setup}\nwith:\n  package-manager-cache: true`],
    ["a script that names a cache", `run: |\n  uses: actions/cache@v6\n  cache: pnpm`],
  ])("lets through %s", (_case, step) => {
    expect(ungated(workflow(step))).toEqual([]);
  });

  it("asks the deploy for both terms of a push to main", () => {
    const condition = conditions["deploy-storybook.yml"];
    const step = (when: string) => workflow(`if: ${when}\nuses: ${cache}`);

    expect(ungated(step("github.ref == 'refs/heads/main' && github.event_name == 'push'"), condition)).toEqual([]);
    expect(ungated(step("github.ref == 'refs/heads/main'"), condition)).toHaveLength(1);
    expect(ungated(step("github.event_name == 'push'"), condition)).toHaveLength(1);
    expect(ungated(step(gate), condition)).toHaveLength(1);
  });

  it.each([
    ["USE_CACHE of the workflow", `env:\n  USE_CACHE: true\n${workflow("run: make")}`],
    ["a cache input passed to a called workflow", "jobs:\n  gates:\n    uses: ./a.yml\n    with:\n      cache: true\n"],
  ])("finds %s", (_case, source) => {
    expect(ungated(source)).toHaveLength(1);
  });

  it.each([
    ["a flow mapping", workflow(`{ uses: actions/cache@v6 }`)],
    ["inputs in a flow mapping", workflow(`uses: ${setup}\nwith: { cache: pnpm }`)],
    ["an alias", workflow(`uses: ${setup}\nwith: *inputs`)],
    ["a value over two lines", workflow(`if: ${gate}\n  || always()\nuses: ${cache}`)],
    ["a workflow without a job", "on: push\n"],
    ["a step that is not a mapping", workflow(`? uses : actions/cache@v6`)],
  ])("refuses %s, which it cannot read", (_case, source) => {
    expect(() => ungated(source)).toThrow();
  });
});
