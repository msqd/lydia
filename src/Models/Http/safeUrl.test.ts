import { HOSTILE_URLS } from "@msqd/lydia/hostileInputs.test-utils";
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
    ["\\\\cdn.example.com/a.pdf"],
    ["/\\cdn.example.com/a.pdf"],
    ["\\/cdn.example.com/a.pdf"],
    ["/\t/cdn.example.com/a.pdf"],
    ["!"],
    [" ! "],
  ])("keeps %j", (url) => {
    expect(safeUrl(url)).toBe(url);
  });

  describe("protocol-relative rule", () => {
    const bases = ["http://page.test/a/b", "https://page.test/a/b", "file:///home/u/a/b"];

    it.each([
      ["//h.test/p"],
      ["\\\\h.test/p"],
      ["/\\h.test/p"],
      ["\\/h.test/p"],
      ["/\t/h.test/p"],
      ["/\n/h.test/p"],
      ["\t/\n\\h.test/p"],
      ["\r\\\t/h.test/p"],
      [" //h.test/p"],
      ["\u0001//h.test/p"],
    ])("keeps %j, which a browser resolves to another host on every base", (url) => {
      for (const base of bases) expect(new URL(url, base).host).toBe("h.test");
      expect(safeUrl(url)).toBe(url);
    });

    it.each([["/ /h.test/p"], ["/x/h.test/p"], ["\\h.test/p"], ["/h.test/p"]])(
      "keeps %j, which stays on the page's host",
      (url) => {
        for (const base of bases.slice(0, 2)) expect(new URL(url, base).host).toBe("page.test");
        expect(safeUrl(url)).toBe(url);
      },
    );
  });

  it.each(HOSTILE_URLS)("refuses %j", (url) => {
    expect(safeUrl(url)).toBeUndefined();
  });

  it.each([
    ["http://"],
    ["https://exa mple.com"],
    [""],
    [" "],
    ["\t\n "],
    ["\u0000"],
    ["\u0001 "],
    [" \u001f"],
    ["\u0000\u0001\u001f "],
    ["\u00a0"],
    ["\u00a0\u3000"],
    ["\u2028\ufeff"],
    [" \u1680\u0001"],
  ])("refuses %j", (url) => {
    expect(safeUrl(url)).toBeUndefined();
  });

  it.each(Array.from({ length: 0x21 }, (_, code) => [code]))(
    "refuses a URL made of the code point %i only (C0 controls and the space)",
    (code) => {
      const char = String.fromCharCode(code as number);
      expect(safeUrl(char)).toBeUndefined();
      expect(safeUrl(`${char}${char}`)).toBeUndefined();
    },
  );

  it("keeps a URL that has content next to a control character", () => {
    expect(safeUrl("\u0001a.pdf")).toBe("\u0001a.pdf");
    expect(safeUrl("\u00a0a.pdf\u3000")).toBe("\u00a0a.pdf\u3000");
  });
});
