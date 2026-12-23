import { render } from "@testing-library/react";
import { act, createElement, Suspense, use } from "react";
import { throwOnActWarnings } from "./vitest.act-guard";

const pending = new Promise<string>(() => {});
const Suspends = () => createElement("p", null, use(pending));

// React prints this warning once per test file: one test only.
it("catches a component that suspends inside an act() that is not awaited", async () => {
  act(() => {
    render(createElement(Suspense, { fallback: "Loading" }, createElement(Suspends)));
  });
  await new Promise((resolve) => setTimeout(resolve));

  expect(() => throwOnActWarnings()).toThrow("A component suspended inside an `act` scope");
});
