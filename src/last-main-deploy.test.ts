// @vitest-environment node
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The commit a release builds /next/ from, whose code it runs. The script runs as deploy-storybook.yml runs it, in a
 * temporary repository, against a `gh` that answers like GitHub.
 */
const script = resolve(__dirname, "../scripts/last-main-deploy.mjs");
const workflow = readFileSync(resolve(__dirname, "../.github/workflows/deploy-storybook.yml"), "utf8");
const deployJob = /^ {2}deploy:\n {4}name: (.+)$/m.exec(workflow)?.[1];
const gatesJob = /^ {2}gates:\n {4}name: (.+)$/m.exec(workflow)?.[1];
const gatesPassed = { name: `${gatesJob} / Run Tests`, conclusion: "success" };

const repository = { id: 1 };
const fork = { id: 2 };

interface Run {
  id: number;
  event: string;
  head_branch: string;
  head_repository: { id: number } | null;
  repository: { id: number };
  head_sha: string;
  run_started_at: string;
  conclusion: string;
  jobs: { name: string | undefined; conclusion: string }[];
}

let dir: string;
let good: string;
let newer: string;
let offMain: string;

function git(...args: string[]): string {
  const identity = ["-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false"];
  const { status, stdout, stderr } = spawnSync("git", [...identity, ...args], { cwd: dir, encoding: "utf8" });
  if (status !== 0) throw new Error(stderr);
  return stdout.trim();
}

function commit(message: string): string {
  git("commit", "--allow-empty", "--quiet", "-m", message);
  return git("rev-parse", "HEAD");
}

const at = (minutes: number) => new Date(Date.UTC(2026, 0, 1, 0, minutes)).toISOString();

/** A deploy of the commit `good` from `main`, before any other run. */
function deploy(overrides: Partial<Run> = {}): Run {
  return {
    id: 1,
    event: "push",
    head_branch: "main",
    head_repository: repository,
    repository,
    head_sha: good,
    run_started_at: at(0),
    conclusion: "success",
    jobs: [gatesPassed, { name: "Build Storybook", conclusion: "success" }, { name: deployJob, conclusion: "success" }],
    ...overrides,
  };
}

/**
 * A `gh` that holds these runs, listed in this order. Like GitHub, it matches `branch` on the name alone, returns 100
 * runs a page and 1,000 a search.
 */
function github(...runs: Run[]): void {
  writeFileSync(join(dir, "runs.json"), JSON.stringify(runs));
  const gh = join(dir, "bin/gh");
  writeFileSync(
    gh,
    `#!${process.execPath}
const runs = JSON.parse(require("node:fs").readFileSync(${JSON.stringify(join(dir, "runs.json"))}, "utf8"));
const args = process.argv.slice(2);
const url = new URL(args.at(-1), "https://api.github.com");
const query = url.searchParams;
const jobsOf = /\\/actions\\/runs\\/(\\d+)\\/jobs$/.exec(url.pathname)?.[1];
let pages;
if (jobsOf) {
  pages = [{ jobs: runs.find((run) => run.id === Number(jobsOf)).jobs }];
} else if (url.pathname.endsWith("/actions/workflows/deploy-storybook.yml/runs")) {
  const matches = (name, value) => !query.has(name) || query.get(name) === value;
  const found = runs
    .filter((run) => matches("branch", run.head_branch) && matches("event", run.event) && matches("status", run.conclusion))
    .slice(0, 1000);
  pages = [];
  do pages.push({ workflow_runs: found.splice(0, 100) }); while (found.length);
} else {
  console.error("gh: Not Found (HTTP 404)");
  process.exit(1);
}
if (!args.includes("--paginate")) pages = pages.slice(0, 1);
process.stdout.write(JSON.stringify(pages));
`,
  );
  chmodSync(gh, 0o755);
}

const lastMainDeploy = () => spawnSync(process.execPath, [script], { cwd: dir, encoding: "utf8" });

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "lydia-last-main-deploy-"));
  mkdirSync(join(dir, "bin"));
  vi.stubEnv("PATH", `${join(dir, "bin")}${delimiter}${process.env.PATH}`);
  vi.stubEnv("GIT_DIR", undefined);
  vi.stubEnv("GIT_WORK_TREE", undefined);
  vi.stubEnv("GIT_CEILING_DIRECTORIES", dirname(dir));

  git("init", "--quiet", "-b", "main");
  good = commit("good");
  newer = commit("newer");
  git("update-ref", "refs/remotes/origin/main", "HEAD");
  offMain = commit("off main");
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

describe("the commit of the last deploy of main", () => {
  it.each(["push", "workflow_dispatch"])("is that of a %s on main", (event) => {
    github(deploy(), deploy({ id: 2, event, head_sha: newer, run_started_at: at(1) }));

    expect(lastMainDeploy()).toMatchObject({ status: 0, stdout: `${newer}\n` });
  });

  it("is an older commit when its deploy was re-run last", () => {
    github(deploy({ id: 2, head_sha: newer, run_started_at: at(1) }), deploy({ run_started_at: at(2) }));

    expect(lastMainDeploy()).toMatchObject({ status: 0, stdout: `${good}\n` });
  });

  // Each started last and differs from a deploy of main in what its name says
  it.each<[string, () => Partial<Run>]>([
    ["a pull request", () => ({ event: "pull_request" })],
    ["another repository", () => ({ head_repository: fork })],
    ["a deleted repository", () => ({ head_repository: null })],
    ["another branch", () => ({ head_branch: "feat" })],
    ["a commit that has left main", () => ({ head_sha: offMain })],
    ["a commit this repository does not have", () => ({ head_sha: "0123456789012345678901234567890123456789" })],
    [
      "a tag named main, which deployed nothing",
      () => ({ jobs: [gatesPassed, { name: deployJob, conclusion: "skipped" }] }),
    ],
    [
      "a release, which skips the gates and builds /next/ from an earlier commit",
      () => ({
        event: "workflow_dispatch",
        jobs: [
          { name: gatesJob, conclusion: "skipped" },
          { name: deployJob, conclusion: "success" },
        ],
      }),
    ],
    ["a failed deploy", () => ({ conclusion: "failure" })],
  ])("is not that of %s, and the release still finds the one before", (_case, overrides) => {
    github(deploy({ id: 2, head_sha: newer, run_started_at: at(1), ...overrides() }), deploy());

    expect(lastMainDeploy()).toMatchObject({ status: 0, stdout: `${good}\n` });
  });

  // git reads the short name `origin/main` as the tag first
  it("is not a commit off main that a tag named origin/main holds", () => {
    git("tag", "origin/main", offMain);
    github(deploy({ id: 2, head_sha: offMain, run_started_at: at(1) }), deploy());

    expect(lastMainDeploy()).toMatchObject({ status: 0, stdout: `${good}\n` });
  });

  it("is found behind more pull request runs than a search returns", () => {
    const foreign = Array.from({ length: 1001 }, (_, index) =>
      deploy({ id: index + 2, event: "pull_request", head_repository: fork, run_started_at: at(index + 1) }),
    );
    github(...foreign, deploy());

    expect(lastMainDeploy()).toMatchObject({ status: 0, stdout: `${good}\n` });
  });

  it("is found on a later page: an old run, re-run last", () => {
    const pushes = Array.from({ length: 100 }, (_, index) =>
      deploy({ id: index + 2, head_sha: newer, run_started_at: at(index) }),
    );
    github(...pushes, deploy({ run_started_at: at(200) }));

    expect(lastMainDeploy()).toMatchObject({ status: 0, stdout: `${good}\n` });
  });

  it("fails when there is none", () => {
    github(deploy({ head_repository: fork }));

    const { status, stdout, stderr } = lastMainDeploy();

    expect({ status, stdout }).toEqual({ status: 1, stdout: "" });
    expect(stderr).toContain("::error::No successful deploy of main");
  });

  it("fails when GitHub does not answer", () => {
    github();
    writeFileSync(join(dir, "bin/gh"), "#!/bin/sh\necho 'gh: HTTP 502' >&2\nexit 1\n");

    const { status, stdout, stderr } = lastMainDeploy();

    expect({ status, stdout }).toEqual({ status: 1, stdout: "" });
    expect(stderr).toContain("HTTP 502");
  });
});
