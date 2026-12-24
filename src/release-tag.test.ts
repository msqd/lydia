// @vitest-environment node
import { spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isRelease } from "../.storybook/version";
import { parseReleaseTag } from "../scripts/release-tag";

/**
 * The release-tag rule and its three readers: publish.yml's check-tag, the Storybook root's choice in
 * deploy-storybook.yml, and `isRelease`. The scripts run as the workflows run them, in a temporary repository.
 */
const scripts = resolve(__dirname, "../scripts");

let dir: string;

function run(command: string, ...args: string[]) {
  return spawnSync(command, args, { cwd: dir, encoding: "utf8" });
}

function git(...args: string[]): void {
  const identity = ["-c", "user.name=Test", "-c", "user.email=test@example.com"];
  const { status, stderr } = run("git", ...identity, "-c", "commit.gpgsign=false", "-c", "tag.gpgsign=false", ...args);
  if (status !== 0) throw new Error(stderr);
}

function setPackageVersion(version: string): void {
  writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "@msqd/lydia", type: "module", version }));
}

/** An `npm` that serves these versions, and answers like the registry for any other. */
function registry(served: string[], otherwise = "npm error code E404"): void {
  const npm = join(dir, "bin/npm");
  writeFileSync(
    npm,
    `#!/bin/sh
for version in ${served.join(" ")}; do
  [ "$2" = "@msqd/lydia@$version" ] && { echo "$version"; exit 0; }
done
echo "${otherwise}" >&2
exit 1
`,
  );
  chmodSync(npm, 0o755);
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "lydia-release-tag-"));
  mkdirSync(join(dir, "bin"));
  mkdirSync(join(dir, "scripts"));
  for (const script of ["release-tag.ts", "check-release-tag.mjs", "latest-release.mjs", "is-published.mjs"]) {
    copyFileSync(join(scripts, script), join(dir, "scripts", script));
  }
  setPackageVersion("0.13.0");
  vi.stubEnv("PATH", `${join(dir, "bin")}${delimiter}${process.env.PATH}`);
  vi.stubEnv("GIT_DIR", undefined);
  vi.stubEnv("GIT_WORK_TREE", undefined);
  vi.stubEnv("GIT_CEILING_DIRECTORIES", dirname(dir));
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

describe("parseReleaseTag", () => {
  it.each([
    ["v0.13.0", { version: "0.13.0", prerelease: false }],
    ["v10.20.30", { version: "10.20.30", prerelease: false }],
    ["v0.13.0-rc.1", { version: "0.13.0-rc.1", prerelease: true }],
    ["v0.0.0-stage", { version: "0.0.0-stage", prerelease: true }],
  ])("reads the version of %s", (tag, release) => {
    expect(parseReleaseTag(tag)).toEqual(release);
  });

  it.each([
    "",
    "main",
    "0.13.0",
    "v1",
    "v1.2",
    "v1.2.3.4",
    "v01.2.3",
    "v1.2.3-",
    "v1.2.3-rc..1",
    "v1.2.3-01",
    "v1.2.3+build",
    "xv1.2.3",
    "v1.2.3\n",
    "v1.2.3-$(id)",
  ])("refuses %j", (tag) => {
    expect(parseReleaseTag(tag)).toBeUndefined();
  });
});

describe("a tag against the package version", () => {
  it.each([
    ["a release", "v0.13.0", "0.13.0", true],
    ["a prerelease", "v0.13.0-rc.1", "0.13.0-rc.1", true],
    ["a tag that differs from package.json", "v0.13.1", "0.13.0", false],
    ["a prerelease of the package version", "v0.13.0-rc.1", "0.13.0", false],
    ["a non-version tag", "vnext", "0.13.0", false],
    // Equal to `v<version>`: only the shared rule refuses it
    ["a tag that is no version, though package.json says the same", "vnext", "next", false],
  ])("gives check-tag and isRelease the same verdict on %s", (_case, tag, version, verdict) => {
    setPackageVersion(version);

    expect(run(process.execPath, "scripts/check-release-tag.mjs", tag).status).toBe(verdict ? 0 : 1);
    expect(isRelease({ ref: tag, version, commit: "0469903" })).toBe(verdict);
  });

  it("refuses a missing tag", () => {
    expect(run(process.execPath, "scripts/check-release-tag.mjs").status).toBe(1);
  });
});

describe("the release at the Storybook root", () => {
  const latestRelease = (...own: string[]) => run(process.execPath, "scripts/latest-release.mjs", ...own);

  function tagOnMain(...tags: string[]): void {
    for (const tag of tags) git("tag", tag);
  }

  beforeEach(() => {
    git("init", "--quiet", "-b", "main");
    git("commit", "--allow-empty", "--quiet", "-m", "commit");
    git("update-ref", "refs/remotes/origin/main", "HEAD");
  });

  it("is the highest version, not the last in text order", () => {
    const versions = Array.from({ length: 10 }, (_, index) => `0.${index + 2}.0`);
    tagOnMain(...versions.map((version) => `v${version}`));
    registry(versions);

    expect(latestRelease()).toMatchObject({ status: 0, stdout: "v0.11.0\n" });
  });

  it("skips a version npm does not serve, and says so", () => {
    tagOnMain("v0.11.0", "v0.12.0", "v0.13.0");
    registry(["0.11.0", "0.12.0"]);

    const { status, stdout, stderr } = latestRelease();

    expect({ status, stdout }).toEqual({ status: 0, stdout: "v0.12.0\n" });
    expect(stderr).toContain("::warning::v0.13.0 is not on npm");
  });

  it("is never a prerelease nor a non-version tag, served or not", () => {
    tagOnMain("v0.12.0", "v0.13.0-rc.1", "vnext", "v1");
    registry(["0.12.0", "0.13.0-rc.1", "next", "1"]);

    expect(latestRelease()).toMatchObject({ status: 0, stdout: "v0.12.0\n" });
  });

  it("is never a tag off main", () => {
    tagOnMain("v0.12.0");
    git("commit", "--allow-empty", "--quiet", "-m", "off main");
    git("tag", "v0.13.0");
    registry(["0.12.0", "0.13.0"]);

    expect(latestRelease()).toMatchObject({ status: 0, stdout: "v0.12.0\n" });
  });

  // git reads the short name `origin/main` as the tag first
  it("is never a tag off main that a tag named origin/main holds", () => {
    tagOnMain("v0.12.0");
    git("commit", "--allow-empty", "--quiet", "-m", "off main");
    git("tag", "v0.13.0");
    git("tag", "origin/main");
    registry(["0.12.0", "0.13.0"]);

    expect(latestRelease()).toMatchObject({ status: 0, stdout: "v0.12.0\n" });
  });

  // Without a `ref`, actions/checkout sets origin/main to the run's commit once main has moved
  it("is chosen in a checkout that leaves origin/main at the tip when an older deploy is re-run", () => {
    const workflow = readFileSync(resolve(__dirname, "../.github/workflows/deploy-storybook.yml"), "utf8");
    const checkout = workflow.split(/^ {6}- /m).find((step) => /^ {10}path: run$/m.test(step));

    expect(checkout).toMatch(/^ {10}ref: \$\{\{ github\.sha \}\}$/m);
  });

  it("fails when the registry cannot tell, rather than falling back to an older release", () => {
    tagOnMain("v0.12.0", "v0.13.0");
    registry(["0.12.0"], "npm error code ECONNREFUSED");

    const { status, stdout, stderr } = latestRelease();

    expect({ status, stdout }).toEqual({ status: 1, stdout: "" });
    expect(stderr).toContain("ECONNREFUSED");
  });

  it("fails when npm serves no release", () => {
    tagOnMain("v0.12.0");
    registry([]);

    expect(latestRelease()).toMatchObject({ status: 1, stdout: "" });
  });

  describe("on a release", () => {
    it("fails when npm does not serve the release's own version yet, rather than falling back to an older one", () => {
      tagOnMain("v0.12.0", "v0.13.0");
      registry(["0.12.0"]);

      const { status, stdout, stderr } = latestRelease("v0.13.0");

      expect({ status, stdout }).toEqual({ status: 1, stdout: "" });
      expect(stderr).toContain("from v0.13.0 up");
    });

    it("fails when its own tag is not on main", () => {
      tagOnMain("v0.12.0");
      registry(["0.12.0", "0.13.0"]);

      expect(latestRelease("v0.13.0")).toMatchObject({ status: 1, stdout: "" });
    });

    it.each([
      ["its own version", "v0.13.0", ["0.12.0", "0.13.0"], "v0.13.0"],
      ["its own version, below one that npm does not serve", "v0.12.0", ["0.12.0"], "v0.12.0"],
      ["a higher version, for a backport", "v0.12.0", ["0.12.0", "0.13.0"], "v0.13.0"],
      ["the highest release, for a prerelease", "v0.14.0-rc.1", ["0.12.0", "0.14.0-rc.1"], "v0.12.0"],
      // What the workflow passes on a push to main
      ["the highest release, for a run with no version of its own", "", ["0.12.0"], "v0.12.0"],
    ])("is %s", (_case, own, served, root) => {
      tagOnMain("v0.12.0", "v0.13.0", "v0.14.0-rc.1");
      registry(served);

      expect(latestRelease(own)).toMatchObject({ status: 0, stdout: `${root}\n` });
    });
  });
});
