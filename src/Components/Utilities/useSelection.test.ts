import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useSelection } from "./useSelection";

describe("useSelection", () => {
  it.each([
    ["uncontrolled", undefined, "b"],
    ["controlled", "a", "a"],
  ])("reports a pick to onSelect when %s", (_mode, value, shown) => {
    const onSelect = vi.fn();
    const { result } = renderHook(() => useSelection<string>(value, "selected", onSelect));

    act(() => result.current[1]("b"));

    expect(onSelect).toHaveBeenCalledExactlyOnceWith("b");
    expect(result.current[0]).toBe(shown);
  });
});
