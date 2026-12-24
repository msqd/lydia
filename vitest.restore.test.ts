import { expect, it, vi } from "vitest";
import { stubNavigator } from "./src/stubNavigator.test-utils";

// Two identical runs: whichever comes second sees what the first one left, in any order.
it.each([1, 2])("starts from restored globals and spies (run %i)", () => {
  expect("lydiaStub" in globalThis).toBe(false);
  expect(vi.isMockFunction(Math.random)).toBe(false);
  expect("sendBeacon" in navigator).toBe(false);

  vi.stubGlobal("lydiaStub", true);
  vi.spyOn(Math, "random");
  stubNavigator("sendBeacon", vi.fn());
});
