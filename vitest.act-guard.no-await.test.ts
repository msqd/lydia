import "@testing-library/react";
import { act } from "react";
import { throwOnActWarnings } from "./vitest.act-guard";

// React prints this warning once per test file: one test only.
it("catches an async act() that is not awaited", async () => {
  act(async () => {});
  await new Promise((resolve) => setTimeout(resolve));

  expect(() => throwOnActWarnings()).toThrow("You called act(async () => ...) without await");
});
