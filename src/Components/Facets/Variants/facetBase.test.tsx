import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { emitOrClear, facetResetAction } from "./facetBase";

describe("emitOrClear", () => {
  it("emits a non-empty object", () => {
    const onFiltersChange = vi.fn();
    emitOrClear({ name: "time", onFiltersChange }, { startDate: "2024-01-01" });
    expect(onFiltersChange).toHaveBeenCalledWith("time", { startDate: "2024-01-01" });
  });

  it("emits a non-empty array", () => {
    const onFiltersChange = vi.fn();
    emitOrClear({ name: "tags", onFiltersChange }, ["a"]);
    expect(onFiltersChange).toHaveBeenCalledWith("tags", ["a"]);
  });

  it.each([{}, []])("clears the filter on an empty value %j", (value) => {
    const onFiltersChange = vi.fn();
    emitOrClear({ name: "time", onFiltersChange }, value);
    expect(onFiltersChange).toHaveBeenCalledWith("time", undefined);
  });
});

describe("facetResetAction", () => {
  it("renders nothing when no filter is active", () => {
    expect(facetResetAction({ name: "time", title: "Time", onFiltersChange: vi.fn() }, false)).toBeUndefined();
  });

  it("renders a reset link that clears the filter by name", () => {
    const onFiltersChange = vi.fn();
    render(<div>{facetResetAction({ name: "time", title: "Time", onFiltersChange }, true)}</div>);
    fireEvent.click(screen.getByRole("button", { name: "Reset Time" }));
    expect(onFiltersChange).toHaveBeenCalledWith("time", undefined);
  });
});
