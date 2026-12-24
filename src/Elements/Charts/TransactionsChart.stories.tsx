import type { OverviewTransaction } from "@msqd/lydia/Models";
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as echarts from "echarts/core";
import { expect, waitFor, within } from "storybook/test";
import { TransactionsChart } from "./TransactionsChart";

const meta: Meta<typeof TransactionsChart> = {
  title: "Elements/Charts/TransactionsChart",
  component: TransactionsChart,
  tags: ["autodocs"],
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "A responsive bar chart displaying transaction metrics over time with intelligent display adaptation. When bars are wide enough, it shows split bars with transaction count labels and separate error/cached indicators. When bars are too narrow (high data density), it merges into unified stacked bars for better readability. The time format automatically adapts to the provided time range (1h: minutes, 24h: hours, 7d/1m: days).",
      },
    },
  },
  argTypes: {
    data: {
      description: "Array of transaction data points with count, errors, cached values, and timestamps",
      control: "object",
    },
    timeRange: {
      description: "Time range to display (1h, 24h, 7d, 1m, 1y) - affects the date/time formatting",
      control: "select",
      options: ["1h", "24h", "7d", "1m", "1y"],
    },
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

// Generate time-aware sample data that respects user perspective
const generateSampleData = (timeRange: string): OverviewTransaction[] => {
  const data: OverviewTransaction[] = [];
  const now = new Date();

  switch (timeRange) {
    case "1h": {
      // Last hour, minute by minute (60 data points)
      const startTime = new Date(now);
      startTime.setMinutes(now.getMinutes() - 59, 0, 0);

      for (let i = 0; i < 60; i++) {
        const time = new Date(startTime);
        time.setMinutes(startTime.getMinutes() + i);

        const count = Math.floor(Math.random() * 50) + 10;
        const errors = Math.floor(Math.random() * Math.floor(count * 0.15));
        const cached = Math.floor(Math.random() * Math.floor((count - errors) * 0.3));

        data.push({
          datetime: time.toISOString(),
          count,
          errors,
          cached: Math.min(cached, count - errors),
        });
      }
      break;
    }

    case "24h": {
      // Last 24 hours, hour by hour (24 data points)
      const startTime = new Date(now);
      startTime.setHours(now.getHours() - 23, 0, 0, 0);

      for (let i = 0; i < 24; i++) {
        const time = new Date(startTime);
        time.setHours(startTime.getHours() + i);

        const count = Math.floor(Math.random() * 200) + 50;
        const errors = Math.floor(Math.random() * Math.floor(count * 0.15));
        const cached = Math.floor(Math.random() * Math.floor((count - errors) * 0.3));

        data.push({
          datetime: time.toISOString(),
          count,
          errors,
          cached: Math.min(cached, count - errors),
        });
      }
      break;
    }

    case "7d": {
      // Last 7 days, day by day (7 data points)
      const startTime = new Date(now);
      startTime.setDate(now.getDate() - 6);
      startTime.setHours(0, 0, 0, 0);

      for (let i = 0; i < 7; i++) {
        const time = new Date(startTime);
        time.setDate(startTime.getDate() + i);

        const count = Math.floor(Math.random() * 2000) + 500;
        const errors = Math.floor(Math.random() * Math.floor(count * 0.15));
        const cached = Math.floor(Math.random() * Math.floor((count - errors) * 0.3));

        data.push({
          datetime: time.toISOString(),
          count,
          errors,
          cached: Math.min(cached, count - errors),
        });
      }
      break;
    }

    case "1m": {
      // Last 30 days, day by day (30 data points)
      const startTime = new Date(now);
      startTime.setDate(now.getDate() - 29);
      startTime.setHours(0, 0, 0, 0);

      for (let i = 0; i < 30; i++) {
        const time = new Date(startTime);
        time.setDate(startTime.getDate() + i);

        const count = Math.floor(Math.random() * 3000) + 1000;
        const errors = Math.floor(Math.random() * Math.floor(count * 0.15));
        const cached = Math.floor(Math.random() * Math.floor((count - errors) * 0.3));

        data.push({
          datetime: time.toISOString(),
          count,
          errors,
          cached: Math.min(cached, count - errors),
        });
      }
      break;
    }

    default:
      return generateSampleData("24h");
  }

  return data;
};

export const Default: Story = {
  args: {
    data: generateSampleData("24h"),
    timeRange: "24h",
  },
  parameters: {
    docs: {
      description: {
        story:
          "24-hour view with hourly data points. Shows split bars with transaction labels when bars are wide enough.",
      },
    },
  },
};

export const HourlyData: Story = {
  args: {
    data: generateSampleData("1h"),
    timeRange: "1h",
  },
  parameters: {
    docs: {
      description: {
        story:
          "1-hour view with minute-by-minute data (60 data points). Demonstrates responsive behavior with thin bars that merge errors/cached into single stacked bars with consistent ordering: errors (bottom), cached (middle), successful (top).",
      },
    },
  },
};

export const WeeklyData: Story = {
  args: {
    data: generateSampleData("7d"),
    timeRange: "7d",
  },
  parameters: {
    docs: {
      description: {
        story: "7-day view with daily data points. Wide bars show split display with transaction count labels.",
      },
    },
  },
};

export const MonthlyData: Story = {
  args: {
    data: generateSampleData("1m"),
    timeRange: "1m",
  },
  parameters: {
    docs: {
      description: {
        story: "30-day view with daily data points. Shows how the chart adapts to moderate data density.",
      },
    },
  },
};

export const ResponsiveComparison: Story = {
  render: () => (
    <div className="space-y-8">
      <div>
        <h3 className="text-lg font-semibold mb-2">Few Data Points (Wide Bars)</h3>
        <div className="border p-4 rounded">
          <TransactionsChart data={generateSampleData("7d")} timeRange="7d" />
        </div>
      </div>
      <div>
        <h3 className="text-lg font-semibold mb-2">Many Data Points (Thin Bars)</h3>
        <div className="border p-4 rounded">
          <TransactionsChart data={generateSampleData("1h")} timeRange="1h" />
        </div>
      </div>
    </div>
  ),
  parameters: {
    docs: {
      description: {
        story:
          "Comparison showing how the chart adapts its display based on bar width. Wide bars show split display with labels, thin bars show unified stacked display with consistent color ordering (errors at bottom, cached in middle, successful at top).",
      },
    },
  },
};

export const NoData: Story = {
  args: {
    data: [],
  },
};

const dropped = { transactions: 1240, messages: 2480 };
const nothing = { count: 0, errors: 0, cached: 0 };

/** Fixed figures, with the last bucket flagged so that its tooltip opens against the chart's right edge. */
const incompleteData = (length: number, step: number, flags: Record<number, Partial<OverviewTransaction>>) =>
  Array.from({ length }, (_, i): OverviewTransaction => {
    const count = 40 + ((i * 37) % 160);
    return {
      datetime: new Date(Date.UTC(2026, 11, 17) + i * step).toISOString(),
      count,
      errors: Math.floor(count / 16),
      cached: Math.floor(count / 5),
      ...(i in flags ? { partial: true, dropped, ...flags[i] } : {}),
    };
  });

const weekOfIncompleteData = incompleteData(7, 86_400_000, { 3: {}, 5: nothing, 6: {} });
const hourOfIncompleteData = incompleteData(60, 60_000, { 20: {}, 21: {}, 41: nothing, 59: {} });

const viewport = (width: number) => ({
  parameters: {
    viewport: { options: { [width]: { name: `${width}px`, styles: { width: `${width}px`, height: "844px" } } } },
  },
  globals: { viewport: { value: `${width}` } },
});

/** Opens the tooltip of a bucket as a pointer would, and returns it once it is inside the chart. */
const openTooltip = async (canvasElement: HTMLElement, dataIndex: number, text: string) => {
  const element = await waitFor(() => {
    const found = canvasElement.querySelector<HTMLElement>("[_echarts_instance_]");
    if (!found?.querySelector("canvas")) throw new Error("The chart is not drawn yet");
    return found;
  });

  return waitFor(async () => {
    echarts.getInstanceByDom(element)?.dispatchAction({ type: "showTip", seriesIndex: 0, dataIndex });
    const tooltip = within(element).getByText(text).closest<HTMLElement>("div[style*='position']");
    if (!tooltip) throw new Error("No tooltip");
    const chart = element.getBoundingClientRect();
    const box = tooltip.getBoundingClientRect();
    await expect(box.left).toBeGreaterThanOrEqual(chart.left);
    await expect(box.right).toBeLessThanOrEqual(chart.right);
    await expect(box.top).toBeGreaterThanOrEqual(chart.top);
    await expect(box.bottom).toBeLessThanOrEqual(chart.bottom);
    return tooltip;
  });
};

const sentence = "Incomplete data: some traffic is missing.";

export const IncompleteWideBars: Story = {
  args: { data: weekOfIncompleteData, timeRange: "7d" },
  ...viewport(1280),
  play: async ({ canvasElement }) => {
    const last = weekOfIncompleteData.length - 1;
    const tooltip = await openTooltip(canvasElement, last, sentence);
    // The counts of the bucket itself: the hatch is not among the series the tooltip reads.
    await expect(tooltip).toHaveTextContent("Transactions: 102Cached: 20 (19.6%)Errors: 6 (5.9%)");
    await expect(tooltip).toHaveTextContent("Dropped transactions: 1,240Dropped messages: 2,480");

    const empty = await openTooltip(canvasElement, 5, "No transactions recorded");
    await expect(empty).toHaveTextContent(sentence);
  },
};

const thinPlay: Story["play"] = async ({ canvasElement }) => {
  const tooltip = await openTooltip(canvasElement, hourOfIncompleteData.length - 1, sentence);
  await expect(tooltip).toHaveTextContent("Transactions: 143Cached: 28 (19.6%)Errors: 8 (5.6%)");

  const empty = await openTooltip(canvasElement, 41, "No transactions recorded");
  await expect(empty).toHaveTextContent(sentence);
};

export const IncompleteThinBars: Story = {
  args: { data: hourOfIncompleteData, timeRange: "1h" },
  ...viewport(1280),
  play: thinPlay,
};

export const IncompleteThinBarsNarrow: Story = {
  args: { data: hourOfIncompleteData, timeRange: "1h" },
  ...viewport(390),
  play: thinPlay,
};

/** A kind name as long as a consumer may send it ends with an ellipsis, on one line, its count whole. */
export const IncompleteLongKind: Story = {
  args: {
    data: incompleteData(24, 3_600_000, {
      23: { dropped: { [`transactions_${"over_the_quota_".repeat(8)}`]: 1240, messages: 2480 } },
    }),
    timeRange: "24h",
  },
  ...viewport(390),
  play: async ({ canvasElement }) => {
    const tooltip = await openTooltip(canvasElement, 23, sentence);
    const line = within(tooltip).getByText(/^transactions_/);
    const count = within(tooltip).getByText(": 1,240");
    const short = within(tooltip).getByText("messages").parentElement;
    const wrapper = line.parentElement;
    if (!short || !wrapper) throw new Error("No drop line");

    // The long line is as high as a short one, and its count stays in the box.
    await expect(wrapper.getBoundingClientRect().height).toBe(short.getBoundingClientRect().height);
    await expect(count.getBoundingClientRect().right).toBeLessThanOrEqual(tooltip.getBoundingClientRect().right);
    // The name is cut, and says so.
    await expect(line.scrollWidth).toBeGreaterThan(line.clientWidth);
    await expect(getComputedStyle(line).textOverflow).toBe("ellipsis");
  },
};

/**
 * More kinds than the tooltip holds, among them a name too long for a line and a count past the safe integers: the
 * largest stay, above `and N more`, and the tooltip stays inside the chart.
 */
export const IncompleteManyKinds: Story = {
  args: {
    data: incompleteData(24, 3_600_000, {
      23: {
        dropped: {
          ...Object.fromEntries(Array.from({ length: 1000 }, (_, i) => [`kind_${i}`, i])),
          [`transactions_${"over_the_quota_".repeat(200)}`]: 1240,
          messages: 1e308,
        },
      },
    }),
    timeRange: "24h",
  },
  ...viewport(390),
  play: async ({ canvasElement }) => {
    const tooltip = await openTooltip(canvasElement, 23, sentence);
    await expect(tooltip).toHaveTextContent("Dropped messages: 1E308and 997 more");
  },
};
