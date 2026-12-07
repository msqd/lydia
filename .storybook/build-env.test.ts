// @vitest-environment node
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import packageJson from "../package.json";
import { buildEnv } from "./build-env";

const releaseTag = `v${packageJson.version}`;

describe("buildEnv", () => {
  let dir: string;

  function git(...args: string[]): string {
    return execFileSync(
      "git",
      ["-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", ...args],
      { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    ).trim();
  }

  function commit(): string {
    git("commit", "--allow-empty", "--quiet", "-m", "commit");
    return git("rev-parse", "HEAD");
  }

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "lydia-build-env-"));
    // git finds the temporary repository, never the one the tests run from
    vi.stubEnv("STORYBOOK_LYDIA_REF", undefined);
    vi.stubEnv("GIT_DIR", undefined);
    vi.stubEnv("GIT_WORK_TREE", undefined);
    vi.stubEnv("GIT_CEILING_DIRECTORIES", dirname(dir));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true, force: true });
  });

  it("names the release tag of the package version when HEAD carries it", () => {
    git("init", "--quiet", "-b", "work");
    const sha = commit();
    git("tag", "v0.0.0-other");
    git("tag", releaseTag);

    expect(buildEnv(dir)).toEqual({
      STORYBOOK_LYDIA_VERSION: packageJson.version,
      STORYBOOK_LYDIA_COMMIT: sha,
      STORYBOOK_LYDIA_REF: releaseTag,
    });
  });

  it("names the current branch when HEAD carries no release tag of the package version", () => {
    git("init", "--quiet", "-b", "feature/label");
    commit();
    git("tag", releaseTag);
    const sha = commit();
    git("tag", "v0.0.0-other");

    expect(buildEnv(dir)).toMatchObject({ STORYBOOK_LYDIA_COMMIT: sha, STORYBOOK_LYDIA_REF: "feature/label" });
  });

  it("names HEAD on a detached HEAD without the release tag", () => {
    git("init", "--quiet", "-b", "work");
    const sha = commit();
    git("checkout", "--quiet", "--detach");

    expect(buildEnv(dir)).toMatchObject({ STORYBOOK_LYDIA_COMMIT: sha, STORYBOOK_LYDIA_REF: "HEAD" });
  });

  it("names the commit unknown outside a repository", () => {
    expect(buildEnv(dir)).toEqual({
      STORYBOOK_LYDIA_VERSION: packageJson.version,
      STORYBOOK_LYDIA_COMMIT: "unknown",
      STORYBOOK_LYDIA_REF: "HEAD",
    });
  });

  it("takes the ref the deploy sets over the one git finds", () => {
    git("init", "--quiet", "-b", "work");
    commit();
    git("tag", releaseTag);
    vi.stubEnv("STORYBOOK_LYDIA_REF", "main");

    expect(buildEnv(dir).STORYBOOK_LYDIA_REF).toBe("main");
  });
});
