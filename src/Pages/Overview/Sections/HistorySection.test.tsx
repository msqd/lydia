import { sampleEndpointHealth } from "@msqd/lydia/Elements/Charts/TransactionsHistoryView.samples";
import { render } from "@testing-library/react";
import ReactEChartsCore from "echarts-for-react/lib/core.js";
import { cloneElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HistorySection } from "./HistorySection";

// ECharts renders to a canvas, which jsdom does not provide.
vi.mock("echarts-for-react/lib/core.js", () => ({ default: vi.fn(() => null) }));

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
