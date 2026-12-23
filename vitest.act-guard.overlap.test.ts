import "@testing-library/react";
import { act } from "react";
import { throwOnActWarnings } from "./vitest.act-guard";

// Overlapping calls leave React's act() depth wrong for the rest of the file: one test only.
it("catches overlapping act() calls", async () => {
  const first = act(async () => {});
  const second = act(async () => {});
  await first;
  await second;

  expect(() => throwOnActWarnings()).toThrow("You seem to have overlapping act() calls");
});
