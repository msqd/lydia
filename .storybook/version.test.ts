import { describe, expect, it } from "vitest";
import { documentedBuild, isRelease, sidebarTitle, sidebarUrl } from "./version";

const release = { version: "0.7.0", commit: "0469903aa1b2c3d4e5f60718293a4b5c6d7e8f90", ref: "v0.7.0" };
const main = { ...release, ref: "main" };

describe("documented build", () => {
  it("is a release when built from the tag of its package version", () => {
    expect(isRelease(release)).toBe(true);
    expect(isRelease(main)).toBe(false);
    expect(isRelease({ ...release, ref: "v0.6.1" })).toBe(false);
  });

  it("titles the sidebar with the ref and the short commit", () => {
    expect(sidebarTitle(release)).toBe("Lydia · v0.7.0 · 0469903");
    expect(sidebarTitle(main)).toBe("Lydia · main · 0469903");
  });

  it("shows a ref holding markup as text, since Storybook renders the title as HTML", () => {
    const ref = `fix/<img src=x onerror="alert('&')">`;
    const brand = document.createElement("div");

    brand.innerHTML = sidebarTitle({ ...main, ref });

    expect(brand.textContent).toBe(`Lydia · ${ref} · 0469903`);
    expect(brand.children).toHaveLength(0);
  });

  it("links a release to its GitHub release and anything else to its commit", () => {
    expect(sidebarUrl(release)).toBe("https://github.com/msqd/lydia/releases/tag/v0.7.0");
    expect(sidebarUrl(main)).toBe(`https://github.com/msqd/lydia/commit/${main.commit}`);
  });

  it("reads the build from the variables the Storybook config injects", () => {
    expect(
      documentedBuild({
        STORYBOOK_LYDIA_VERSION: "0.7.0",
        STORYBOOK_LYDIA_COMMIT: release.commit,
        STORYBOOK_LYDIA_REF: "v0.7.0",
      }),
    ).toEqual(release);
  });

  it("has no build to show when a variable is missing", () => {
    expect(documentedBuild({ STORYBOOK_LYDIA_VERSION: "0.7.0", STORYBOOK_LYDIA_REF: "main" })).toBeUndefined();
  });
});
