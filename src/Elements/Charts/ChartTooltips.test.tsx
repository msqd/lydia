import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { SummaryRateChart } from "@msqd/lydia/Components/Charts";
import type { OverviewTransaction } from "@msqd/lydia/Models";
import { render } from "@testing-library/react";
import ReactEChartsCore from "echarts-for-react/lib/core.js";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { NOT_SHIPPED } from "../../../scripts/not-shipped";
import { SummaryPerformancesChart } from "./SummaryPerformancesChart";
import { TransactionsChart } from "./TransactionsChart";

// ECharts renders to a canvas, which jsdom does not provide. See Testing.mdx, What to mock.
vi.mock("echarts-for-react/lib/core.js", () => ({ default: vi.fn(() => null) }));

const datetime = "2026-01-01T00:00:00Z";
const hostile = '"><i style="color:red">';

const hover = (chart: ReactElement, name = "00:00") => {
  render(chart);
  const { tooltip } = vi.mocked(ReactEChartsCore).mock.lastCall![0].option as {
    tooltip: { formatter: (params: unknown) => string };
  };
  const element = document.createElement("div");
  element.innerHTML = tooltip.formatter([0, 1, 2].map(() => ({ name, value: 1, dataIndex: 0 })));
  return element;
};

const transactions = (length: number, extra: Partial<OverviewTransaction> = {}) => (
  <TransactionsChart
    data={Array.from({ length }, () => ({ datetime, count: 10, errors: 1, cached: 2, ...extra }))}
    timeRange="24h"
  />
);
const kinds = (length: number) => Object.fromEntries(Array.from({ length }, (_, i) => [`kind_${i}`, i]));

// ECharts writes a tooltip with `innerHTML`, where `style-src 'self'` blocks every `style` attribute.
describe("Chart tooltips under the recommended Content-Security-Policy", () => {
  it.each([
    ["SummaryRateChart", <SummaryRateChart key="" data={[{ datetime, value: 1 }]} />],
    ["SummaryPerformancesChart", <SummaryPerformancesChart key="" data={[{ datetime, value: 1 }]} />],
    ["TransactionsChart, wide bars", transactions(3)],
    ["TransactionsChart, thin bars", transactions(200)],
    ["a count of 0", transactions(3, { count: 0 })],
    ["a flagged bucket, wide bars", transactions(3, { partial: true, dropped: kinds(6) })],
    ["a flagged bucket, thin bars", transactions(200, { partial: true, dropped: kinds(6) })],
    ["a flagged bucket with no drop counts", transactions(3, { partial: true })],
    ["a flagged count of 0", transactions(3, { partial: true, count: 0, dropped: kinds(1) })],
    ["a flagged bucket with 200 kinds", transactions(3, { partial: true, dropped: kinds(200) })],
    ["a flagged bucket with a hostile kind", transactions(3, { partial: true, dropped: { [hostile]: 1 } })],
  ])("carries no style attribute: %s", (_name, chart) => {
    const tooltip = hover(chart, hostile);

    expect(tooltip).toHaveTextContent(hostile);
    expect(tooltip.querySelectorAll("[style]")).toHaveLength(0);
  });

  it("has no style attribute in any HTML string of the shipped source", () => {
    const src = resolve(__dirname, "../..");
    const writing = (readdirSync(src, { recursive: true }) as string[])
      .filter((file) => /\.tsx?$/.test(file) && !NOT_SHIPPED.test(file))
      .filter((file) => /\bstyle=\\?["'`$]/.test(readFileSync(join(src, file), "utf-8")));

    expect(writing).toEqual([]);
  });
});
