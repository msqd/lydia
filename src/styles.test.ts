import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

// Validates the built CSS bundle in dist/, so it only runs after a build.
describe.skipIf(!existsSync(resolve(__dirname, "../dist")))("CSS Export (needs `pnpm build`)", () => {
  const distPath = resolve(__dirname, "../dist");
  const cssPath = resolve(distPath, "styles/styles.css");

  // Cache CSS content to avoid repeated file system access
  let cssContent: string;

  beforeAll(() => {
    // Read CSS file once and reuse across all tests for better performance
    cssContent = readFileSync(cssPath, "utf-8");
  });

  it("should generate CSS file in correct location", () => {
    expect(existsSync(cssPath)).toBe(true);
  });

  it("should include Tailwind CSS base styles", () => {
    // Check for Tailwind CSS presence
    expect(cssContent).toContain("tailwindcss");
    expect(cssContent).toContain("@layer");
  });

  it("should include custom theme variables", () => {
    // Check for Lydia's custom primary colors
    expect(cssContent).toContain("--color-primary-500:#3d5c9e");
    expect(cssContent).toContain("--color-primary-900:#1c2f65");

    // `--font-sans` is the namespace Tailwind 4 reads. Asserting the declared name is not
    // enough: `--font-family-sans` was declared for a long time while every `font-sans`
    // utility resolved to Tailwind's own default, which has no Lato in it.
    expect(cssContent).toContain("--font-sans:Lato");
    expect(cssContent).toContain(".font-sans{font-family:var(--font-sans)}");
  });

  it("should include component-specific styles", () => {
    // Check for Input component styles (minified)
    expect(cssContent).toContain("calendar-icon-right");
    expect(cssContent).toContain(".calendar-icon-right");

    // Check for RangeSlider component styles
    expect(cssContent).toContain("range-slider-input");

    // Check for Prism syntax highlighting styles
    expect(cssContent).toContain("token.comment");
    expect(cssContent).not.toContain("language-");
  });

  it("should embed the fonts, so no consumer has to serve them", () => {
    expect(cssContent).toContain("@font-face");
    expect(cssContent).toContain("font-family:Lato");
    expect(cssContent.match(/url\(data:font\/woff2;base64,/g)).toHaveLength(4);
    expect(cssContent).not.toMatch(/url\(["']?\//);
  });

  it("should have predictable CSS file name (no hash)", () => {
    const cssFileName = cssPath.split("/").pop();
    expect(cssFileName).toBe("styles.css");

    // Ensure no hash in filename
    expect(cssFileName).not.toMatch(/-[a-f0-9]{8}/);
  });

  it("should contain utility classes for common patterns", () => {
    // Check for common utility classes that components use
    expect(cssContent).toContain(".flex");
    expect(cssContent).toContain(".text-sm");
    expect(cssContent).toContain(".bg-primary-500");
    expect(cssContent).toContain(".border-gray-200");
    expect(cssContent).toContain(".hover\\:bg-gray-100");
  });

  // The tooltip has no `style` attribute to fall back on: it is laid out by these alone.
  it("should contain the utilities of the incomplete-data tooltip", () => {
    const source = readFileSync(resolve(__dirname, "Elements/Charts/IncompleteData.tsx"), "utf-8");
    const classes = [...source.matchAll(/ class="([^"]+)"/g)].flatMap(([, names]) => names?.split(" ") ?? []);

    expect(classes).toContain("max-w-[15rem]");
    for (const name of classes) expect(cssContent).toContain(`.${name.replace(/[^\w-]/g, "\\$&")}{`);
  });
});
