import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

/**
 * The variables `version.ts` reads, computed when Storybook builds, from the git repository at `cwd`.
 * The ref is `STORYBOOK_LYDIA_REF` when set (the deploy workflow sets it), else the release tag on HEAD,
 * else the current branch, else `HEAD`. The commit is `unknown` outside a repository or before the first commit.
 */
export function buildEnv(cwd: string = process.cwd()): Record<string, string> {
  const git = (...args: string[]): string => {
    try {
      return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    } catch {
      return "";
    }
  };
  const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as {
    version: string;
  };
  const tag = `v${version}`;
  const ref =
    process.env.STORYBOOK_LYDIA_REF ||
    (git("tag", "--points-at", "HEAD").split("\n").includes(tag) ? tag : git("branch", "--show-current") || "HEAD");
  return {
    STORYBOOK_LYDIA_VERSION: version,
    STORYBOOK_LYDIA_COMMIT: git("rev-parse", "--verify", "HEAD") || "unknown",
    STORYBOOK_LYDIA_REF: ref,
  };
}
