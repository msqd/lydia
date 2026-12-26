import { SummaryPerformancesChart } from "@msqd/lydia/Elements/Charts/SummaryPerformancesChart";
import { TransactionsChart } from "@msqd/lydia/Elements/Charts/TransactionsChart";
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SummaryRateChart } from "./SummaryRateChart";

// ECharts renders to a canvas, which jsdom does not provide: the engine is replaced, the React wrapper of
// echarts-for-react is the real one.
const engine = vi.hoisted(() => {
  const charts = new Map<HTMLElement, unknown>();
  const resize = vi.fn<(options?: unknown) => void>();
  return {
    resize,
    use: () => {},
    getInstanceByDom: (dom: HTMLElement) => charts.get(dom),
    dispose: (dom: HTMLElement) => charts.delete(dom),
    init: (dom: HTMLElement) => {
      let width = dom.clientWidth;
      const chart = {
        on: (_event: string, finished: () => void) => finished(),
        off: () => {},
        setOption: () => {},
        showLoading: () => {},
        hideLoading: () => {},
        getDom: () => dom,
        getWidth: () => width,
        resize: (options?: unknown) => {
          width = dom.clientWidth;
          resize(options);
        },
      };
      charts.set(dom, chart);
      return chart;
    },
  };
});
vi.mock("echarts/core", () => engine);

const observers = new Set<FakeResizeObserver>();
class FakeResizeObserver {
  private readonly callback: () => void;
  constructor(callback: () => void) {
    this.callback = callback;
  }
  observe() {
    observers.add(this);
    this.callback();
  }
  unobserve() {}
  disconnect() {
    observers.delete(this);
  }
  notify() {
    this.callback();
  }
}

let containerWidth = 0;

const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

const resizeTo = (width: number) =>
  act(async () => {
    containerWidth = width;
    for (const observer of observers) observer.notify();
  });

const points = [{ value: 10, datetime: "2025-06-04T10:00:00Z" }];
const buckets = [{ datetime: "2025-06-04T10:00:00Z", count: 4, errors: 1, cached: 1 }];

describe.each([
  ["SummaryRateChart", () => <SummaryRateChart data={points} />],
  ["SummaryPerformancesChart", () => <SummaryPerformancesChart data={points} />],
  ["TransactionsChart", () => <TransactionsChart data={buckets} />],
])("%s, on a container resize", (_name, chart) => {
  beforeEach(() => {
    vi.useFakeTimers();
    containerWidth = 400;
    observers.clear();
    engine.resize.mockClear();
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(() => containerWidth);
    vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(() => containerWidth);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const mount = async () => {
    const view = render(chart());
    await wait(500);
    return view;
  };

  it("resizes once, without asking for another height", async () => {
    await mount();

    await resizeTo(600);
    await wait(500);

    expect(engine.resize.mock.calls).toEqual([[undefined]]);
  });

  it("does not resize on mount", async () => {
    await mount();

    expect(engine.resize).not.toHaveBeenCalled();
  });

  it("waits for 60 ms without a new size", async () => {
    await mount();

    await resizeTo(500);
    await wait(40);
    await resizeTo(600);
    await wait(59);
    expect(engine.resize).not.toHaveBeenCalled();

    await wait(1);
    expect(engine.resize).toHaveBeenCalledOnce();
  });

  it("stops observing and drops a pending resize when unmounted", async () => {
    const { unmount } = await mount();

    await resizeTo(600);
    unmount();
    await wait(500);

    expect(observers.size).toBe(0);
    expect(engine.resize).not.toHaveBeenCalled();
  });

  it("follows one ResizeObserver, not the window", async () => {
    await mount();

    expect(observers.size).toBe(1);
    containerWidth = 600;
    await act(async () => void window.dispatchEvent(new Event("resize")));
    await wait(500);

    expect(engine.resize).not.toHaveBeenCalled();
  });

  it("keeps its size while hidden, and resizes when shown at another width", async () => {
    await mount();

    await resizeTo(0);
    await wait(500);
    expect(engine.resize).not.toHaveBeenCalled();

    await resizeTo(600);
    await wait(500);
    expect(engine.resize).toHaveBeenCalledOnce();
  });
});
