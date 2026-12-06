import { describe, expect, it } from "vitest";
import { headerKey } from "./headerKey";

describe("headerKey", () => {
  it("folds ASCII letters to lower case and leaves the rest as is", () => {
    expect(headerKey("Content-Type")).toBe("content-type");
    expect(headerKey("X-Foo_1")).toBe("x-foo_1");
  });

  it("does not fold non-ASCII letters, so the Kelvin sign is not a k", () => {
    expect(headerKey("x-K")).toBe("x-K");
    expect(headerKey("İ")).toBe("İ");
  });

  it("still folds the ASCII letters of a name that has non-ASCII ones", () => {
    expect(headerKey("X-K-Foo")).toBe("x-K-foo");
  });
});
