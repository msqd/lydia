// @vitest-environment node
import { execFileSync } from "node:child_process";
import { afterEach, describe, expect, it, vi } from "vitest";
import packageJson from "../package.json";
import { buildEnv } from "./build-env";

describe("buildEnv", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("injects the package version and the full commit", () => {
    const env = buildEnv();

    expect(env.STORYBOOK_LYDIA_VERSION).toBe(packageJson.version);
    expect(env.STORYBOOK_LYDIA_COMMIT).toBe(execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim());
  });

  it("takes the ref the deploy sets over the one git finds", () => {
    vi.stubEnv("STORYBOOK_LYDIA_REF", "main");

    expect(buildEnv().STORYBOOK_LYDIA_REF).toBe("main");
  });
});
