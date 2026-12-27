import { sampleEndpointHealth } from "@msqd/lydia/Elements/Charts/TransactionsHistoryView.samples";
import { act, render, screen } from "@testing-library/react";
import ReactEChartsCore from "echarts-for-react/lib/core.js";
import { type ComponentProps, cloneElement, StrictMode } from "react";
import { createPortal } from "react-dom";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HistorySection } from "./HistorySection";

// ECharts renders to a canvas, which jsdom does not provide.
vi.mock("echarts-for-react/lib/core.js", () => ({ default: vi.fn(() => <div data-chart="" />) }));

vi.mock("@msqd/lydia/Models/Formatting", async (importOriginal) => {
  const { pinFormattingLocale } = await import("@msqd/lydia/Models/Formatting.test-utils");
  return pinFormattingLocale(await importOriginal(), "en-US");
});

const endpoint = (name: string, timeRange?: string) => {
  const sample = sampleEndpointHealth(name, { count: 100, errorRate: 0, tpdex: 90 });
  const transactions = [{ datetime: "2026-12-01T00:00:00Z", count: 100, errors: 0, cached: 0 }];
  return { name, data: { ...sample.data, timeRange: timeRange as string, transactions } };
};

/** The x axis labels of every chart of a section holding the aggregate and one endpoint, as last rendered. */
const axisLabels = () =>
  vi
    .mocked(ReactEChartsCore)
    .mock.calls.slice(-2)
    .map(([props]) => (props.option as { xAxis: { data: string[] } }).xAxis.data[0]);

const section = (dataTimeRange: string | undefined, utcDays?: boolean) => (
  <HistorySection
    // The selector's range, not the data's: labels follow the data.
    timeRange="7d"
    onTimeRangeChange={() => {}}
    transactions={endpoint("all", dataTimeRange).data}
    endpoints={[endpoint("api", dataTimeRange)]}
    utcDays={utcDays}
  />
);

describe("HistorySection with utcDays", () => {
  beforeEach(() => {
    vi.stubEnv("TZ", "America/New_York");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ["7d", "Tue, Dec 1"],
    ["1m", "Dec 1"],
    ["1y", "Dec 2026"],
  ])("labels the %s buckets of every chart in UTC", (range, expected) => {
    render(section(range, true));

    expect(axisLabels()).toEqual([expected, expected]);
  });

  it("labels the buckets in the viewer's time zone without it", () => {
    render(section("7d"));

    expect(axisLabels()).toEqual(["Mon, Nov 30", "Mon, Nov 30"]);
  });

  it.each(["1h", "24h"])("keeps the %s buckets in the viewer's time zone", (range) => {
    render(section(range, true));

    expect(axisLabels().map((label) => label?.replace(/\u202f/g, " "))).toEqual(["07:00 PM", "07:00 PM"]);
  });

  it.each([undefined, "90d"])("labels as before when the data's time range is %o", (range) => {
    render(section(range, true));

    expect(axisLabels()).toEqual(["11/30/2026", "11/30/2026"]);
  });

  it("relabels the charts when utcDays changes", () => {
    // The same data both times: new data would redraw the charts whatever the prop does.
    const element = section("7d");
    const { rerender } = render(element);
    rerender(cloneElement(element, { utcDays: true }));

    expect(axisLabels()).toEqual(["Tue, Dec 1", "Tue, Dec 1"]);
  });
});

/** jsdom has no `IntersectionObserver`: this one reports what a test says is near the visible part. */
class FakeObserver {
  static all: FakeObserver[] = [];
  targets: Element[] = [];
  released = false;
  readonly callback: (entries: Array<{ target: Element; isIntersecting: boolean }>) => void;
  readonly options: IntersectionObserverInit;

  constructor(callback: FakeObserver["callback"], options: IntersectionObserverInit) {
    this.callback = callback;
    this.options = options;
    FakeObserver.all.push(this);
  }

  observe(target: Element) {
    this.targets.push(target);
  }

  disconnect() {
    this.released = true;
  }
}

const live = () => FakeObserver.all.filter((observer) => !observer.released);

/** The card a title names. */
const card = (title: string) =>
  screen.getByRole("heading", { name: title }).parentElement?.parentElement as HTMLElement;

const hasChart = (title: string) => card(title).querySelector("[data-chart]") !== null;

/** Reports the chart of a card as near the visible part, then as each of `then` says, in one delivery. */
const see = (title: string, ...then: boolean[]) =>
  act(() => {
    for (const observer of live()) {
      const [target] = observer.targets;
      if (target && card(title).contains(target)) {
        observer.callback([true, ...then].map((isIntersecting) => ({ target, isIntersecting })));
      }
    }
  });

const data = (count: number, partial = false) => ({
  ...endpoint("sample", "7d").data,
  count,
  transactions: [{ datetime: "2026-12-01T00:00:00Z", count, errors: 0, cached: 0, partial }],
});

type SectionProps = ComponentProps<typeof HistorySection>;

const deferred = (names: string[], props: Partial<SectionProps> = {}) => (
  <HistorySection
    timeRange="7d"
    onTimeRangeChange={() => {}}
    transactions={data(100)}
    endpoints={names.map((name) => ({ name, data: data(100) }))}
    {...props}
  />
);

const mountedTitles = (titles: string[]) => titles.filter(hasChart);

/** The data of the chart drawn last, as its first series holds it. */
const lastDrawn = () => {
  const [props] = vi.mocked(ReactEChartsCore).mock.lastCall as unknown as [{ option: unknown }];
  return JSON.stringify((props.option as { series: unknown }).series);
};

describe("HistorySection, charts mounted when near the visible part", () => {
  beforeEach(() => {
    FakeObserver.all = [];
    vi.stubGlobal("IntersectionObserver", FakeObserver);
  });

  it("mounts no chart until it is near, then only that one", () => {
    render(deferred(["a", "b"]));
    expect(mountedTitles(["Transactions", "a", "b"])).toEqual([]);

    see("a");

    expect(mountedTitles(["Transactions", "a", "b"])).toEqual(["a"]);
  });

  it("shows the title, badge, figures and incomplete data legend of a chart that waits", () => {
    render(deferred(["a"], { endpoints: [{ name: "a", data: data(1234, true) }] }));

    expect(hasChart("a")).toBe(false);
    for (const text of ["a", "Healthy", "Mean duration", "Errors", "Incomplete data"]) {
      expect(card("a")).toHaveTextContent(text);
    }
  });

  it("keeps a chart once mounted, and releases its observer", () => {
    render(deferred(["a"]));
    const [, observer] = FakeObserver.all;

    see("a");
    expect(observer?.released).toBe(true);
    act(() => observer?.callback([{ target: observer.targets[0] as Element, isIntersecting: false }]));

    expect(hasChart("a")).toBe(true);
  });

  it("mounts a chart that came and left again before the browser reported it", () => {
    render(deferred(["a"]));

    see("a", false);

    expect(hasChart("a")).toBe(true);
  });

  it("leaves a chart waiting when it is reported away", () => {
    render(deferred(["a"]));

    act(() => {
      for (const observer of live()) {
        observer.callback([{ target: observer.targets[0] as Element, isIntersecting: false }]);
      }
    });

    expect(mountedTitles(["Transactions", "a"])).toEqual([]);
  });

  it("asks for one screen of margin around each scrolling container, where the browser knows `scrollMargin`", () => {
    vi.stubGlobal(
      "IntersectionObserver",
      class extends FakeObserver {
        get scrollMargin() {
          return "";
        }
      },
    );

    render(deferred([]));

    expect(FakeObserver.all.map(({ options }) => options)).toEqual([{ scrollMargin: "100% 0px" }]);
  });

  it("asks for one screen of margin around the window, where the browser has no `scrollMargin`", () => {
    render(deferred([]));

    expect(FakeObserver.all.map(({ options }) => options)).toEqual([{ rootMargin: "100% 0px" }]);
  });

  it("draws the data it has when it mounts, and the data that changes after", () => {
    const { rerender } = render(deferred([], { transactions: data(1111) }));
    rerender(deferred([], { transactions: data(2222) }));
    expect(hasChart("Transactions")).toBe(false);

    see("Transactions");
    expect(lastDrawn()).toContain("2222");
    expect(lastDrawn()).not.toContain("1111");

    rerender(deferred([], { transactions: data(3333) }));
    expect(lastDrawn()).toContain("3333");
  });

  it("mounts every chart at once with eagerCharts, without observing", () => {
    render(deferred(["a", "b"], { eagerCharts: true }));

    expect(mountedTitles(["Transactions", "a", "b"])).toEqual(["Transactions", "a", "b"]);
    expect(FakeObserver.all).toHaveLength(0);
  });

  it("mounts the waiting charts when eagerCharts turns on, and keeps them when it turns off", () => {
    const { rerender } = render(deferred(["a"]));

    rerender(deferred(["a"], { eagerCharts: true }));
    expect(mountedTitles(["Transactions", "a"])).toEqual(["Transactions", "a"]);
    expect(live()).toHaveLength(0);

    rerender(deferred(["a"], { eagerCharts: false }));
    expect(mountedTitles(["Transactions", "a"])).toEqual(["Transactions", "a"]);
  });

  it.each(["true", "false", 1, null, {}])("reads eagerCharts %o as absent", (value) => {
    render(deferred(["a"], { eagerCharts: value as unknown as boolean }));

    expect(mountedTitles(["Transactions", "a"])).toEqual([]);
  });

  it("keeps each endpoint's chart, mounted or waiting, when endpoints are added, removed or reordered", () => {
    const { rerender } = render(deferred(["a", "b", "c"]));
    see("b");

    rerender(deferred(["c", "d", "b"]));

    expect(mountedTitles(["c", "d", "b"])).toEqual(["b"]);
    // The aggregate, `c` and `d`: `a` is gone and `b` is mounted.
    expect(live()).toHaveLength(3);
    see("d");
    expect(mountedTitles(["c", "d", "b"])).toEqual(["d", "b"]);
  });

  it("releases every observer on unmount", () => {
    const { unmount } = render(deferred(["a", "b"]));
    expect(live()).toHaveLength(3);

    unmount();

    expect(live()).toHaveLength(0);
  });

  it("mounts charts under StrictMode, and releases every observer", () => {
    const { unmount } = render(<StrictMode>{deferred(["a"])}</StrictMode>);
    expect(live()).toHaveLength(2);

    see("a");
    expect(mountedTitles(["Transactions", "a"])).toEqual(["a"]);
    unmount();

    expect(live()).toHaveLength(0);
  });

  /** Renders through a portal into the document of another window, as a `window.open` window receives one. */
  const renderInAnotherWindow = (observer: typeof FakeObserver | undefined) => {
    const frame = document.body.appendChild(document.createElement("iframe"));
    const view = frame.contentWindow as Window;
    Object.defineProperty(view, "IntersectionObserver", { configurable: true, value: observer });
    const { unmount } = render(createPortal(deferred(["a"]), frame.contentDocument?.body as HTMLElement));
    const charts = () => frame.contentDocument?.querySelectorAll("[data-chart]").length;
    return {
      charts,
      remove: () => {
        unmount();
        frame.remove();
      },
    };
  };

  it("observes with the `IntersectionObserver` of the window each chart is in, and reads its margin there", () => {
    class OtherWindowObserver extends FakeObserver {
      get scrollMargin() {
        return "";
      }
    }

    const { remove } = renderInAnotherWindow(OtherWindowObserver);

    expect(live().map((observer) => observer.constructor)).toEqual([OtherWindowObserver, OtherWindowObserver]);
    expect(live().map(({ options }) => options)).toEqual([{ scrollMargin: "100% 0px" }, { scrollMargin: "100% 0px" }]);
    remove();
  });

  it("mounts every chart in a window without `IntersectionObserver`", () => {
    const { charts, remove } = renderInAnotherWindow(undefined);

    expect(charts()).toBe(2);
    expect(FakeObserver.all).toHaveLength(0);
    remove();
  });

  it.each([false, true])("hydrates a server render without error, eagerCharts %o", (eagerCharts) => {
    const errors = vi.spyOn(console, "error");
    const recoverable = vi.fn();
    const element = deferred(["a"], { eagerCharts });
    const container = document.body.appendChild(document.createElement("div"));
    vi.stubGlobal("IntersectionObserver", undefined);
    container.innerHTML = renderToString(element);
    expect(container.querySelectorAll("[data-chart]")).toHaveLength(eagerCharts ? 2 : 0);
    vi.stubGlobal("IntersectionObserver", FakeObserver);

    const { unmount } = render(element, { container, hydrate: true, onRecoverableError: recoverable });

    expect(errors).not.toHaveBeenCalled();
    expect(recoverable).not.toHaveBeenCalled();
    expect(mountedTitles(["Transactions", "a"])).toEqual(eagerCharts ? ["Transactions", "a"] : []);
    unmount();
    container.remove();
  });
});

describe("HistorySection without IntersectionObserver", () => {
  it("mounts every chart", () => {
    expect(typeof IntersectionObserver).toBe("undefined");

    render(deferred(["a", "b"]));

    expect(mountedTitles(["Transactions", "a", "b"])).toEqual(["Transactions", "a", "b"]);
  });
});
