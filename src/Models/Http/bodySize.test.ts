import { describe, expect, it } from "vitest";
import { bodySize } from "./bodySize";

describe("bodySize", () => {
  it("prefers the size of the message over Content-Length", () => {
    expect(bodySize(10, "20")).toBe(10);
  });

  it("keeps a size of 0", () => {
    expect(bodySize(0, "20")).toBe(0);
  });

  it("falls back on Content-Length", () => {
    expect(bodySize(undefined, "2048")).toBe(2048);
    expect(bodySize(undefined, " 7 ")).toBe(7);
  });

  it.each([undefined, null, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, "10", {}])("ignores the size %j", (size) => {
    expect(bodySize(size, "5")).toBe(5);
  });

  it.each([undefined, null, "", "  ", "\u00a0\u3000", "abc", "-1", "1.5", "1e3", "0x10", 42, "99999999999999999999"])(
    "ignores the Content-Length %j",
    (contentLength) => {
      expect(bodySize(undefined, contentLength)).toBeUndefined();
    },
  );
});
