import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { SummaryPerformancesChart } from "@msqd/lydia/Elements/Charts/SummaryPerformancesChart";
import { TransactionsChart } from "@msqd/lydia/Elements/Charts/TransactionsChart";
import { act, cleanup, render } from "@testing-library/react";
import { type ReactElement, StrictMode } from "react";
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
        // As in ECharts, the first render ends later, and never does once the chart is disposed.
        on: (_event: string, finished: () => void) => {
          setTimeout(() => charts.get(dom) === chart && finished(), 20);
        },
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
        dispose: () => charts.delete(dom),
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

const summaryCharts: [string, (compact: boolean) => ReactElement][] = [
  ["SummaryRateChart", (compact) => <SummaryRateChart data={points} compact={compact} />],
  ["SummaryPerformancesChart", (compact) => <SummaryPerformancesChart data={points} compact={compact} />],
];

const charts: [string, () => ReactElement][] = [
  ["SummaryRateChart", () => <SummaryRateChart data={points} />],
  ["SummaryPerformancesChart", () => <SummaryPerformancesChart data={points} />],
  ["TransactionsChart", () => <TransactionsChart data={buckets} />],
];

describe.each(charts)("%s, on a container resize", (_name, chart) => {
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

setFlagsFromString("--expose-gc");
const collectGarbage: () => void = runInNewContext("gc");

/** The chart elements still in memory, among those given, after a forced collection. */
const alive = async (elements: WeakRef<Element>[]) => {
  // The getters' spies keep each element they were called on, Testing Library the last root.
  cleanup();
  vi.clearAllMocks();
  for (let i = 0; i < 3; i++) {
    await new Promise((resolve) => setTimeout(resolve));
    collectGarbage();
  }
  return elements.filter((element) => element.deref()).length;
};

describe.each(summaryCharts)("%s, switched to compact and back", (_name, chart) => {
  beforeEach(() => {
    containerWidth = 400;
    observers.clear();
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(() => containerWidth);
    vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(() => containerWidth);
  });

  // Another height makes echarts-for-react dispose the chart and draw a new one.
  it("leaves nothing in memory and logs nothing", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const elements: WeakRef<Element>[] = [];

    vi.useFakeTimers();
    for (let i = 0; i < 12; i++) {
      const { container, rerender, unmount } = render(chart(false));
      elements.push(new WeakRef(container.querySelector(".echarts-for-react") as Element));
      await wait(500);
      rerender(chart(true));
      await wait(500);
      rerender(chart(false));
      await wait(500);
      unmount();
      await wait(500);
    }
    vi.useRealTimers();

    expect.soft(warn.mock.calls).toEqual([]);
    expect.soft(error.mock.calls).toEqual([]);
    expect(await alive(elements)).toBe(0);
  });
});

describe.each(charts)("%s, once unmounted", (_name, chart) => {
  beforeEach(() => {
    containerWidth = 400;
    observers.clear();
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(() => containerWidth);
    vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(() => containerWidth);
  });

  it.each([
    ["after its first render", false, () => wait(500)],
    ["before its first render ends", false, async () => {}],
    ["in StrictMode", true, () => wait(500)],
    [
      "during the debounce of a resize",
      false,
      async () => {
        await wait(500);
        await resizeTo(600);
        await wait(30);
      },
    ],
  ])("leaves nothing in memory and logs nothing, %s", async (_when, strict, until) => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const elements: WeakRef<Element>[] = [];

    vi.useFakeTimers();
    for (let i = 0; i < 12; i++) {
      containerWidth = 400;
      const { container, unmount } = render(chart(), { wrapper: strict ? StrictMode : undefined });
      elements.push(new WeakRef(container.querySelector(".echarts-for-react") as Element));
      await until();
      unmount();
      await wait(500);
    }
    vi.useRealTimers();

    expect(elements).toHaveLength(12);
    expect.soft(warn.mock.calls).toEqual([]);
    expect.soft(error.mock.calls).toEqual([]);
    expect(await alive(elements)).toBe(0);
  });
});
