import { describe, expect, it } from "vitest";
import { safeUrl } from "./safeUrl";

describe("safeUrl", () => {
  it.each([
    ["https://example.com/a.pdf"],
    ["http://example.com/a.pdf"],
    ["blob:https://example.com/3f1c"],
    ["/files/a.pdf"],
    ["a.pdf?x=1"],
    ["//cdn.example.com/a.pdf"],
  ])("keeps %j", (url) => {
    expect(safeUrl(url)).toBe(url);
  });

  it.each([
    ["javascript:alert(1)"],
    ["JavaScript:alert(1)"],
    ["  javascript:alert(1)"],
    ["java\tscript:alert(1)"],
    ["java\nscript:alert(1)"],
    ["data:text/html,<script>alert(1)</script>"],
    ["data:image/svg+xml,<svg/>"],
    ["vbscript:msgbox(1)"],
    ["file:///etc/passwd"],
    ["http://"],
    ["https://exa mple.com"],
    [""],
    [" "],
    ["\t\n "],
  ])("refuses %j", (url) => {
    expect(safeUrl(url)).toBeUndefined();
  });
});
