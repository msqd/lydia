import { act, render, renderHook } from "@testing-library/react";
import { createElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useChartDimensions } from "./useChartDimensions";

// Mock ResizeObserver
const mockResizeObserver = vi.fn(() => ({
  observe: vi.fn(),
  disconnect: vi.fn(),
  unobserve: vi.fn(),
}));

describe("useChartDimensions", () => {
  beforeEach(() => {
    vi.stubGlobal("ResizeObserver", mockResizeObserver);
    vi.clearAllMocks();
  });

  it("should return default dimensions initially", () => {
    const { result } = renderHook(() => useChartDimensions());

    expect(result.current.dimensions).toEqual({
      containerWidth: 600,
      containerHeight: 300,
      chartAreaWidth: 520, // 600 - 40 - 40
      chartAreaHeight: 240, // 300 - 20 - 40 (default bottom is 40, not 20)
    });
    expect(result.current.containerRef).toBeDefined();
    expect(result.current.containerRef.current).toBeNull();
  });

  it("should use custom default dimensions", () => {
    const { result } = renderHook(() =>
      useChartDimensions({
        defaultWidth: 800,
        defaultHeight: 400,
      }),
    );

    expect(result.current.dimensions).toEqual({
      containerWidth: 800,
      containerHeight: 400,
      chartAreaWidth: 720, // 800 - 40 - 40
      chartAreaHeight: 340, // 400 - 20 - 40 (default padding: top=20, bottom=40)
    });
  });

  it("should use custom padding", () => {
    const { result } = renderHook(() =>
      useChartDimensions({
        defaultWidth: 600,
        defaultHeight: 300,
        padding: { left: 60, right: 60, top: 30, bottom: 50 },
      }),
    );

    expect(result.current.dimensions).toEqual({
      containerWidth: 600,
      containerHeight: 300,
      chartAreaWidth: 480, // 600 - 60 - 60
      chartAreaHeight: 220, // 300 - 30 - 50
    });
  });

  it("should handle partial padding configuration", () => {
    const { result } = renderHook(() =>
      useChartDimensions({
        padding: { left: 50, top: 30 },
      }),
    );

    expect(result.current.dimensions.chartAreaWidth).toBe(550); // 600 - 50 - 0
    expect(result.current.dimensions.chartAreaHeight).toBe(270); // 300 - 30 - 0
  });

  it("should set up ResizeObserver when available", () => {
    const observe = vi.fn();
    const disconnect = vi.fn();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe = observe;
        disconnect = disconnect;
        unobserve = vi.fn();
      },
    );
    const Chart = () => createElement("div", { ref: useChartDimensions().containerRef, "data-testid": "chart" });

    const { getByTestId, unmount } = render(createElement(Chart));

    expect(observe).toHaveBeenCalledWith(getByTestId("chart"));
    expect(disconnect).not.toHaveBeenCalled();
    unmount();
    expect(disconnect).toHaveBeenCalled();
  });

  it("does not listen to the window", () => {
    const addEventListenerSpy = vi.spyOn(window, "addEventListener");

    renderHook(() => useChartDimensions());

    expect(addEventListenerSpy).not.toHaveBeenCalledWith("resize", expect.anything());
  });

  it("should use custom debounce timing", () => {
    const { result } = renderHook(() =>
      useChartDimensions({
        debounceMs: 200,
      }),
    );

    expect(result.current.dimensions).toBeDefined();
  });

  it("should handle case when ResizeObserver is not available", () => {
    vi.stubGlobal("ResizeObserver", undefined);

    const { result } = renderHook(() => useChartDimensions());

    expect(result.current.dimensions).toBeDefined();
    expect(result.current.containerRef).toBeDefined();
  });

  it("should calculate correct chart area with zero padding", () => {
    const { result } = renderHook(() =>
      useChartDimensions({
        defaultWidth: 500,
        defaultHeight: 200,
        padding: { left: 0, right: 0, top: 0, bottom: 0 },
      }),
    );

    expect(result.current.dimensions).toEqual({
      containerWidth: 500,
      containerHeight: 200,
      chartAreaWidth: 500,
      chartAreaHeight: 200,
    });
  });

  it("should handle negative padding gracefully", () => {
    const { result } = renderHook(() =>
      useChartDimensions({
        defaultWidth: 600,
        defaultHeight: 300,
        padding: { left: -10, right: -5, top: -2, bottom: -8 },
      }),
    );

    // Negative padding values are still used in calculation (not treated as 0)
    expect(result.current.dimensions.chartAreaWidth).toBe(615); // 600 - (-10) - (-5) = 615
    expect(result.current.dimensions.chartAreaHeight).toBe(310); // 300 - (-2) - (-8) = 310
  });

  it("should maintain aspect ratio calculations", () => {
    const { result } = renderHook(() =>
      useChartDimensions({
        defaultWidth: 800,
        defaultHeight: 400,
        padding: { left: 50, right: 50, top: 25, bottom: 25 },
      }),
    );

    const { chartAreaWidth, chartAreaHeight } = result.current.dimensions;

    expect(chartAreaWidth).toBe(700); // 800 - 50 - 50
    expect(chartAreaHeight).toBe(350); // 400 - 25 - 25
    expect(chartAreaWidth / chartAreaHeight).toBeCloseTo(2, 1); // Maintain ~2:1 ratio
  });

  it("measures the container once, debounceMs after the last of several resizes", () => {
    vi.useFakeTimers();
    const size = { width: 600 };
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(() => size.width);
    let notify = () => {};
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          notify = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    const widths: number[] = [];
    const Chart = () => {
      const { containerRef, dimensions } = useChartDimensions({ debounceMs: 100 });
      widths.push(dimensions.containerWidth);
      return createElement("div", { ref: containerRef });
    };
    render(createElement(Chart));

    size.width = 800;
    act(() => {
      notify();
      vi.advanceTimersByTime(50);
      notify();
      vi.advanceTimersByTime(99);
    });
    expect(widths.at(-1)).toBe(600);

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(widths.at(-1)).toBe(800);

    vi.useRealTimers();
  });

  it("drops a pending measure when unmounted, even if its container stays", () => {
    vi.useFakeTimers();
    const measure = vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(600);
    let notify = () => {};
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          notify = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    const container = document.createElement("div");
    const { unmount } = renderHook(() => {
      useChartDimensions({ debounceMs: 100 }).containerRef.current = container;
    });

    notify();
    measure.mockClear();
    unmount();
    vi.advanceTimersByTime(500);
    expect(measure).not.toHaveBeenCalled();

    vi.useRealTimers();
  });
});
