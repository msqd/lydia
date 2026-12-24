import { render } from "@testing-library/react";
import { act, createElement, type Dispatch, useState } from "react";
import { throwOnActWarnings } from "./vitest.act-guard";

let setCount: Dispatch<number>;

function Counter() {
  const [count, set] = useState(0);
  setCount = set;
  return createElement("output", null, count);
}

/** Renders a component and updates its state outside act(). */
function updateOutsideAct() {
  render(createElement(Counter));
  setCount(1);
}

describe("act guard", () => {
  it("names the component updated outside act()", () => {
    updateOutsideAct();

    expect(() => throwOnActWarnings()).toThrow("An update to Counter inside a test was not wrapped in act(...)");
  });

  it("survives vi.restoreAllMocks()", () => {
    vi.restoreAllMocks();
    updateOutsideAct();

    expect(() => throwOnActWarnings()).toThrow("not wrapped in act(");
  });

  // Passes only if the setup file's afterEach fails it: nothing in the body can.
  it.fails("fails the test that produced the warning", () => {
    updateOutsideAct();
  });

  it("does not carry a warning over to the next test", () => {
    act(() => {
      render(createElement(Counter));
    });

    expect(() => throwOnActWarnings()).not.toThrow();
  });

  it("leaves any other error to console.error", async () => {
    const guarded = console.error;
    const forwarded = vi.fn();
    console.error = forwarded;
    vi.resetModules();
    const guard = await import("./vitest.act-guard");
    guard.watchActWarnings();

    console.error("Failed to load %s", "transactions");

    expect(() => guard.throwOnActWarnings()).not.toThrow();
    expect(forwarded).toHaveBeenCalledWith("Failed to load %s", "transactions");
    console.error = guarded;
  });
});
