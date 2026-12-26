// @vitest-environment node
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

/**
 * How a release reaches the Storybook root: publish.yml starts deploy-storybook.yml on `main` and waits for it, and that
 * run checks what the site serves. The steps run as written in the workflows, against a `gh` and a `curl` that answer
 * from a script.
 */
const read = (name: string) => readFileSync(resolve(__dirname, "../.github/workflows", name), "utf8");
const publish = read("publish.yml");
const deploy = read("deploy-storybook.yml");

/** The text of a job, up to the next one. */
function job(workflow: string, id: string): string {
  const found = workflow.split(/^(?= {2}[\w-]+:$)/m).find((block) => block.startsWith(`  ${id}:\n`));
  if (!found) throw new Error(`No job ${id}`);
  return found;
}

/** The shell of a step. */
function shell(workflow: string, step: string): string {
  const found = workflow.split(/^(?= {6}- )/m).find((block) => block.startsWith(`      - name: ${step}\n`));
  const run = /^ {8}run: \|\n((?: {10}.*\n|\n)+)/m.exec(found ?? "")?.[1];
  if (!run) throw new Error(`No shell in step ${step}`);
  return run.replace(/^ {10}/gm, "");
}

/** The `permissions` of a job, one per line, comments aside. */
function permissions(block: string): string[] {
  const lines = /^ {4}permissions:\n((?: {6}.*\n)+)/m.exec(block)?.[1]?.split("\n") ?? [];
  return lines.map((line) => line.trim()).filter((line) => line && !line.startsWith("#"));
}

/**
 * Whether a job of the deploy starts in a release's run: the gates skipped, the other jobs before it successful. To an
 * `if` that calls no status function, GitHub adds `success()`, false after a skipped job.
 */
function startsOnRelease(id: string): boolean {
  const condition = /^ {4}if: \$\{\{ (.+) \}\}$/m.exec(job(deploy, id))?.[1];
  if (!condition || !/\b(always|cancelled)\(\)/.test(condition)) return false;
  const evaluate = new Function("always", "cancelled", "needs", "inputs", "github", `return ${condition};`);
  const needs = { gates: { result: "skipped" }, build: { result: "success" }, deploy: { result: "success" } };
  return Boolean(
    evaluate(
      () => true,
      () => false,
      needs,
      { release: "v0.14.0" },
      { ref: "refs/heads/main" },
    ),
  );
}

let dir: string;

/** A command that logs its arguments, then plays the next line of `answers` each time (the last one from then on). */
function command(name: string, answers: string[]): void {
  const file = join(dir, "bin", name);
  answers.forEach((answer, index) => {
    writeFileSync(join(dir, `${name}.${index + 1}`), answer);
  });
  writeFileSync(
    file,
    `#!/bin/bash
echo "$*" >> "${dir}/${name}.log"
n=$(wc -l < "${dir}/${name}.log")
[ "$n" -le ${answers.length} ] || n=${answers.length}
. "${dir}/${name}.$n"
`,
  );
  chmodSync(file, 0o755);
}

const calls = (name: string) => {
  const log = join(dir, `${name}.log`);
  return existsSync(log) ? readFileSync(log, "utf8").trim().split("\n") : [];
};

/** Runs the shell like a workflow does (`bash -e`), with only these variables beside `PATH`. */
function run(script: string, env: Record<string, string>) {
  return spawnSync("bash", ["-e", "-c", script], {
    cwd: dir,
    encoding: "utf8",
    timeout: 20_000,
    env: { PATH: `${join(dir, "bin")}${delimiter}${process.env.PATH}`, GITHUB_REPOSITORY: "msqd/lydia", ...env },
  });
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "lydia-release-deploy-"));
  mkdirSync(join(dir, "bin"));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("the job that starts the deploy of a release", () => {
  const block = job(publish, "storybook");
  const start = () =>
    run(shell(publish, "Deploy Storybook from main and wait"), {
      GITHUB_REF_NAME: "v0.14.0",
      GITHUB_SERVER_URL: "https://github.com",
      POLL_SECONDS: "0",
    });
  const started = "echo 42";

  it("starts one run on main with the release tag, and ends when it succeeds", () => {
    command("gh", [started, "echo 'queued null'", "echo 'in_progress null'", "echo 'completed success'"]);

    expect(start()).toMatchObject({ status: 0 });
    const [dispatch, ...reads] = calls("gh");
    expect(dispatch).toContain("repos/msqd/lydia/actions/workflows/deploy-storybook.yml/dispatches -f ref=main ");
    expect(dispatch).toContain("-f inputs[release]=v0.14.0 ");
    expect(reads).toHaveLength(3);
    for (const call of reads) expect(call).toContain("repos/msqd/lydia/actions/runs/42 ");
  });

  it.each(["failure", "cancelled", "timed_out"])("fails when the run ends with %s", (conclusion) => {
    command("gh", [started, `echo 'completed ${conclusion}'`]);

    const { status, stdout } = start();

    expect(status).toBe(1);
    expect(stdout).toContain(
      `::error::The Storybook deploy ended with ${conclusion}: https://github.com/msqd/lydia/actions/runs/42`,
    );
  });

  it.each([
    ["GitHub refuses the dispatch", "echo '{}'; echo 'HTTP 403' >&2; exit 1"],
    ["GitHub returns no run", "true"],
  ])("fails without waiting when %s", (_case, answer) => {
    command("gh", [answer]);

    expect(start().status).toBe(1);
    expect(calls("gh")).toHaveLength(1);
  });

  it("outlives a failed read of the run", () => {
    command("gh", [started, "exit 1", "echo 'completed success'"]);

    expect(start()).toMatchObject({ status: 0 });
  });

  it("fails when the run can no longer be read", () => {
    command("gh", [started, "exit 1"]);

    const { status, stdout } = start();

    expect(status).toBe(1);
    expect(stdout).toContain("::error::Could not read the state");
  });

  // The run it waits for needs the group: holding it would block both
  it("does not hold the pages concurrency group", () => {
    expect(block).not.toMatch(/^ {4}concurrency:/m);
    expect(deploy).toMatch(/^concurrency:\n {2}group: pages$/m);
  });

  it("has actions: write only, and runs no repository code", () => {
    expect(permissions(block)).toEqual(["actions: write"]);
    expect(block).not.toContain("uses:");
  });
});

describe("the deploy of the site", () => {
  it("is the only job with pages: write, and runs no repository code", () => {
    const holders = [publish, deploy].flatMap((workflow) => workflow.match(/^ +pages: write$/gm) ?? []);
    const block = job(deploy, "deploy");

    expect(holders).toHaveLength(1);
    expect(permissions(block)).toEqual(["pages: write", "id-token: write"]);
    expect(block).not.toMatch(/actions\/checkout|^ +(- )?run:/m);
  });

  // Skipped, a job fails nothing: the release would be green with nothing built, deployed or checked
  it.each(["build", "deploy", "root"])("starts the %s job on a release, which skips the gates", (id) => {
    expect(startsOnRelease(id)).toBe(true);
  });

  it("runs on main only, a release included", () => {
    expect(job(deploy, "deploy")).toMatch(/^ {4}if: .* && github\.ref == 'refs\/heads\/main' \}\}$/m);
    expect(deploy).not.toContain("workflow_call:");
  });

  it("chooses a root that is not lower than the release's own tag", () => {
    expect(deploy).toMatch(/^ {10}OWN_TAG: \$\{\{ inputs\.release \}\}$/m);
    expect(shell(deploy, "Find the latest release")).toContain('scripts/latest-release.mjs "$OWN_TAG"');
  });

  it("names the versions of the site in versions.json", () => {
    for (const checkout of ["release", "next"]) {
      mkdirSync(join(dir, checkout, "storybook-static"), { recursive: true });
      writeFileSync(join(dir, checkout, "storybook-static/index.html"), checkout);
    }

    expect(run(shell(deploy, "Assemble the site"), { ROOT_TAG: "v0.14.0", NEXT_SHA: "abc" })).toMatchObject({
      status: 0,
    });
    expect(JSON.parse(readFileSync(join(dir, "site/versions.json"), "utf8"))).toEqual({ root: "v0.14.0", next: "abc" });
    expect(readFileSync(join(dir, "site/index.html"), "utf8")).toBe("release");
    expect(readFileSync(join(dir, "site/next/index.html"), "utf8")).toBe("next");
  });
});

describe("the check of the root after a release", () => {
  const block = job(deploy, "root");
  const site = (root: string) => `echo '${JSON.stringify({ root, next: "abc" })}'`;
  const check = (env: Record<string, string> = {}) =>
    run(shell(deploy, "Check the root serves the version the build chose"), {
      PAGE_URL: "https://msqd.github.io/lydia/",
      ROOT_TAG: "v0.14.0",
      WAIT_SECONDS: "0",
      ...env,
    });

  beforeEach(() => command("sleep", ["true"]));

  it("passes when the root serves that version", () => {
    command("curl", [site("v0.14.0")]);

    expect(check()).toMatchObject({ status: 0 });
    expect(calls("curl")).toEqual([expect.stringContaining(" https://msqd.github.io/lydia/versions.json")]);
  });

  it("waits while a cache still answers with the previous site", () => {
    command("curl", ["echo 'curl: (22) 404' >&2; exit 22", site("v0.13.0"), site("v0.14.0")]);

    expect(check({ WAIT_SECONDS: "900" })).toMatchObject({ status: 0 });
    expect(calls("curl")).toHaveLength(3);
  });

  // The check knows the build's choice, not the tag: for the backport v0.13.1, the root stays at v0.14.0
  it("compares the root with the choice of the build, not with the release's tag", () => {
    expect(block).toMatch(/^ {10}ROOT_TAG: \$\{\{ needs\.build\.outputs\.root \}\}$/m);
    expect(job(deploy, "build")).toMatch(/^ {6}root: \$\{\{ steps\.release\.outputs\.tag \}\}$/m);
    expect(block).not.toMatch(/ROOT_TAG:.*inputs/);
  });

  it.each([
    ["the previous version", site("v0.13.0"), "serves v0.13.0, not v0.14.0"],
    ["no versions.json", "exit 22", "serves no version, not v0.14.0"],
    ["a page that is not JSON", "echo '<!DOCTYPE html>'", "serves no version, not v0.14.0"],
  ])("fails when the root still serves %s", (_case, answer, message) => {
    command("curl", [answer]);

    const { status, stdout } = check();

    expect(status).toBe(1);
    expect(stdout).toContain(`::error::The Storybook root ${message}`);
  });

  it("fails when nothing was deployed", () => {
    command("curl", [site("v0.14.0")]);

    expect(check({ PAGE_URL: "" }).status).toBe(1);
  });

  it("polls for longer than the 10 minutes of the Pages cache, within the job's time", () => {
    const wait = Number(/WAIT_SECONDS: (\d+)/.exec(block)?.[1]);
    const timeout = Number(/timeout-minutes: (\d+)/.exec(block)?.[1]) * 60;

    expect(wait).toBeGreaterThan(600);
    expect(timeout).toBeGreaterThan(wait);
  });

  it("has no permission at all", () => {
    expect(block).toMatch(/^ {4}permissions: \{\}$/m);
  });
});
