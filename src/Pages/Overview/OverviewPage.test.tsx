import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { chartColorTokens } from "../../Components/Charts/Utils/ChartColors";
import { Drawer } from "../../Components/Dialog/Drawer";
import type { LinkComponentType } from "../../Components/NavBar";
import { hatchToken } from "../../Elements/Charts/IncompleteData";
import { tpdexScale } from "../../Models/Tpdex";
import { OverviewPage } from "./OverviewPage";
import { sampleHistoryData } from "./Sections/HistorySection.samples";
import { sampleSummary } from "./Sections/SummarySection.samples";

const themeTokens = [...Object.values(chartColorTokens), hatchToken, ...tpdexScale.map(({ token }) => token)];

const sampleHistory = { timeRange: "7d", onTimeRangeChange: () => {}, ...sampleHistoryData("7d") };

/**
 * Note: We avoid snapshot testing for components that include ECharts
 * because ECharts instances generate unique IDs on every render,
 * making snapshots unstable and unreliable.
 */

// The charts are mocked because ECharts renders to a canvas jsdom does not provide, and its
// instance ids make snapshots unstable. That is an environment boundary, not a design-system
// component this page hands props to. Everything else here renders for real. See Testing.mdx, What to mock.
// `real` draws the real charts over a mocked ECharts engine, to count what they send it.
const charts = vi.hoisted(() => ({ real: false }));

/** `echarts/core`, down to what echarts-for-react calls: each option sent to a chart is recorded. */
const engine = vi.hoisted(() => {
  const instances = new Map<HTMLElement, unknown>();
  const sent: Array<{ dom: HTMLElement; option: unknown }> = [];
  return {
    sent,
    use: () => {},
    getInstanceByDom: (dom: HTMLElement) => instances.get(dom),
    dispose: (dom: HTMLElement) => instances.delete(dom),
    init: (dom: HTMLElement) => {
      const chart = {
        // As in ECharts, the first render ends later: echarts-for-react then draws the chart for good.
        on: (_event: string, finished: () => void) => {
          setTimeout(() => instances.get(dom) === chart && finished());
        },
        off: () => {},
        setOption: (option: unknown) => sent.push({ dom, option }),
        showLoading: () => {},
        hideLoading: () => {},
        getDom: () => dom,
        getWidth: () => dom.clientWidth,
        resize: () => {},
        dispose: () => instances.delete(dom),
      };
      instances.set(dom, chart);
      return chart;
    },
  };
});
vi.mock("echarts/core", () => engine);

vi.mock("@msqd/lydia/Components/Charts", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@msqd/lydia/Components/Charts")>();
  return {
    SummaryRateChart: (props: Parameters<typeof actual.SummaryRateChart>[0]) =>
      charts.real ? (
        <actual.SummaryRateChart {...props} />
      ) : (
        <div data-testid="summary-rate-chart" data-chart-type="rate">
          Mocked SummaryRateChart
        </div>
      ),
  };
});
vi.mock("@msqd/lydia/Elements/Charts/SummaryPerformancesChart", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@msqd/lydia/Elements/Charts/SummaryPerformancesChart")>();
  return {
    SummaryPerformancesChart: (props: Parameters<typeof actual.SummaryPerformancesChart>[0]) =>
      charts.real ? (
        <actual.SummaryPerformancesChart {...props} />
      ) : (
        <div data-testid="summary-performances-chart" data-chart-type="performances">
          Mocked SummaryPerformancesChart
        </div>
      ),
  };
});
vi.mock("@msqd/lydia/Elements/Charts/TransactionsChart", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@msqd/lydia/Elements/Charts/TransactionsChart")>();
  return {
    TransactionsChart: (props: Parameters<typeof actual.TransactionsChart>[0]) =>
      charts.real ? (
        <actual.TransactionsChart {...props} />
      ) : (
        <div data-testid="transactions-chart" data-chart-type="transactions" data-utc-days={String(props.utcDays)}>
          Mocked TransactionsChart
        </div>
      ),
  };
});

describe("OverviewPage", () => {
  it("renders the Summary and History sections", () => {
    const { container } = render(<OverviewPage summary={sampleSummary} history={sampleHistory} />);

    // Verify the Summary section exists - look for the specific heading
    const summaryHeading = screen.getByRole("heading", { name: /summary/i });
    expect(summaryHeading).toBeInTheDocument();

    // Verify the main container exists
    expect(container.firstChild).toBeInTheDocument();
  });

  it("renders without crashing", () => {
    const { container } = render(<OverviewPage summary={sampleSummary} history={sampleHistory} />);
    expect(container).toBeInTheDocument();
  });

  it("renders mocked chart components", () => {
    render(<OverviewPage summary={sampleSummary} history={sampleHistory} />);

    // Verify that chart components are rendered (mocked versions)
    // Use getAllByTestId to handle multiple elements with same testid
    const summaryPerformancesCharts = screen.queryAllByTestId("summary-performances-chart");
    const summaryRateCharts = screen.queryAllByTestId("summary-rate-chart");
    const transactionsCharts = screen.queryAllByTestId("transactions-chart");

    // At least one chart should be present (depending on the implementation)
    const hasCharts =
      summaryPerformancesCharts.length > 0 || summaryRateCharts.length > 0 || transactionsCharts.length > 0;
    expect(hasCharts).toBe(true);
  });

  it("passes history.utcDays to every transactions chart", () => {
    render(<OverviewPage summary={sampleSummary} history={{ ...sampleHistory, utcDays: true }} />);

    const charts = screen.getAllByTestId("transactions-chart");
    expect(charts).toHaveLength(1 + sampleHistory.endpoints.length);
    for (const chart of charts) {
      expect(chart).toHaveAttribute("data-utc-days", "true");
    }
  });

  it.each([
    ["on the page", { eagerCharts: true }, {}],
    ["on its history", {}, { eagerCharts: true }],
  ])("mounts every history chart at once with eagerCharts %s", (_, page, history) => {
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
    const element = <OverviewPage summary={sampleSummary} history={sampleHistory} />;
    const { rerender } = render(element);
    expect(screen.queryAllByTestId("transactions-chart")).toHaveLength(0);

    rerender(<OverviewPage summary={sampleSummary} history={{ ...sampleHistory, ...history }} {...page} />);

    expect(screen.getAllByTestId("transactions-chart")).toHaveLength(1 + sampleHistory.endpoints.length);
  });

  it("links the panes where the consumer says, through its link component", () => {
    const RoutedLink: LinkComponentType = ({ href, ...rest }) => <a data-routed="" href={href} {...rest} />;

    render(
      <OverviewPage
        summary={{
          ...sampleSummary,
          links: { performance: "/p", transactions: "/t", errors: "/e" },
          linkComponent: RoutedLink,
          windowLabel: "24h",
        }}
        history={sampleHistory}
      />,
    );

    const links = screen.getAllByRole("link", { name: /details/ });
    expect(links.map((link) => link.getAttribute("href"))).toEqual(["/p", "/t", "/e"]);
    for (const link of links) {
      expect(link).toHaveAttribute("data-routed");
    }
    expect(screen.getByRole("heading", { name: "Errors (24h)" })).toBeInTheDocument();
  });

  it("renders no link without links", () => {
    render(<OverviewPage summary={sampleSummary} history={sampleHistory} />);

    expect(screen.queryAllByRole("link", { name: /details/ })).toHaveLength(0);
  });
});

describe("OverviewPage charts and theme colours", () => {
  // Hourly buckets: thin bars, on the Transactions chart and on each endpoint's.
  const history = { timeRange: "1h", onTimeRangeChange: () => {}, ...sampleHistoryData("1h") };
  // Three summary charts, the Transactions chart and one per endpoint.
  const chartCount = 4 + history.endpoints.length;

  const Page = () => {
    const [isOpen, setOpen] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          Open
        </button>
        <OverviewPage summary={sampleSummary} history={history} />
        <Drawer isOpen={isOpen} onClose={() => setOpen(false)} title="Details">
          Content
        </Drawer>
      </>
    );
  };

  const settle = () => act(async () => void (await vi.advanceTimersByTimeAsync(500)));
  const sentTo = () => new Set(engine.sent.map(({ dom }) => dom));

  beforeEach(async () => {
    charts.real = true;
    vi.useFakeTimers();
    engine.sent.length = 0;
    for (const token of themeTokens) document.documentElement.style.setProperty(token, "oklch(50% 0.1 20)");
    render(<Page />);
    await settle();
    expect(sentTo().size).toBe(chartCount);
    engine.sent.length = 0;

    return () => {
      charts.real = false;
      vi.useRealTimers();
      document.documentElement.removeAttribute("style");
    };
  });

  it("sends no option to any chart when a backdrop Drawer opens and closes", async () => {
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    await settle();
    // What the theme's observer is notified of.
    expect(document.documentElement.style.overflow).toBe("hidden");
    expect(engine.sent).toHaveLength(0);

    fireEvent.click(screen.getByRole("button", { name: "Close drawer" }));
    await settle();
    expect(document.documentElement.style.overflow).toBe("");
    expect(engine.sent).toHaveLength(0);
  });

  it("recolours every chart on a theme change", async () => {
    await act(async () => {
      for (const token of themeTokens) document.documentElement.style.setProperty(token, "oklch(0% 0 0)");
    });
    await settle();

    expect(sentTo().size).toBe(chartCount);
    for (const dom of sentTo()) {
      const last = engine.sent.filter((call) => call.dom === dom).at(-1);
      expect(JSON.stringify(last?.option)).toContain("rgb(0, 0, 0)");
    }
  });
});
