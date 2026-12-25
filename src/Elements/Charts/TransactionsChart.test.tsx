import { stubThemeTokens } from "@msqd/lydia/Components/Utilities/Testing";
import type { OverviewTransaction } from "@msqd/lydia/Models";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import ReactEChartsCore from "echarts-for-react/lib/core.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TransactionsChart } from "./TransactionsChart";

// ECharts renders to a canvas, which jsdom does not provide. This is an environment boundary
// rather than a design-system component, so it stays mocked. See Testing.mdx, What to mock.
vi.mock("echarts-for-react/lib/core.js", () => ({
  default: vi.fn().mockImplementation(({ opts }) => (
    <div data-testid="mock-echarts" style={{ height: opts.height, width: opts.width }}>
      Chart Mock
    </div>
  )),
}));

describe("TransactionsChart", () => {
  const createMockData = (count: number) => {
    return Array.from({ length: count }, (_, i) => ({
      datetime: new Date(Date.UTC(2024, 0, 1, i)).toISOString(),
      count: 50 + ((i * 37) % 100),
      errors: i % 10,
      cached: (i * 3) % 20,
    }));
  };

  const twoPoints = [
    { datetime: "2024-01-01T00:00:00Z", count: 100, errors: 5, cached: 25 },
    { datetime: "2024-01-01T01:00:00Z", count: 200, errors: 20, cached: 50 },
  ];
  // Too many points for separate bars: the two above, alternating.
  const manyPoints = Array.from({ length: 200 }, (_, i) => ({ ...twoPoints[i % 2]! }));

  const lastOption = () => {
    const calls = vi.mocked(ReactEChartsCore).mock.calls;
    return calls[calls.length - 1]![0].option as {
      series: Array<{ name: string; data: number[]; color?: string; label?: { color?: string } }>;
    };
  };

  describe("Basic Rendering", () => {
    it("renders the chart component", () => {
      const mockData = createMockData(3);
      render(<TransactionsChart data={mockData} />);

      const chart = screen.getByTestId("mock-echarts");
      expect(chart).toBeInTheDocument();
      expect(chart).toHaveTextContent("Chart Mock");
    });

    it("accepts timeRange prop", () => {
      const mockData = createMockData(3);
      render(<TransactionsChart data={mockData} timeRange="24h" />);

      const chart = screen.getByTestId("mock-echarts");
      expect(chart).toBeInTheDocument();
    });

    it("creates chart with wrapper div for responsive behavior", () => {
      const mockData = createMockData(3);
      const { container } = render(<TransactionsChart data={mockData} />);

      // Should have a wrapper div with 100% width to enable container width detection
      const wrapper = container.firstChild as HTMLElement;
      expect(wrapper).toHaveStyle({ width: "100%" });
    });

    it("handles empty data without crashing", () => {
      render(<TransactionsChart data={[]} />);

      const chart = screen.getByTestId("mock-echarts");
      expect(chart).toBeInTheDocument();
    });
  });

  describe("Responsive Features", () => {
    it("renders successfully with different data sizes", () => {
      const dataSizes = [1, 5, 20, 60, 100];

      dataSizes.forEach((size) => {
        const mockData = createMockData(size);
        const { unmount } = render(<TransactionsChart data={mockData} />);

        const chart = screen.getByTestId("mock-echarts");
        expect(chart).toBeInTheDocument();

        unmount();
      });
    });

    it("renders with different time ranges", () => {
      const mockData = createMockData(10);
      const timeRanges = ["1h", "24h", "7d", "1m", "1y"];

      timeRanges.forEach((timeRange) => {
        const { unmount } = render(<TransactionsChart data={mockData} timeRange={timeRange} />);

        const chart = screen.getByTestId("mock-echarts");
        expect(chart).toBeInTheDocument();

        unmount();
      });
    });
  });

  describe("Chart Configuration", () => {
    it("sets correct chart height", () => {
      const mockData = createMockData(5);
      render(<TransactionsChart data={mockData} />);

      const chart = screen.getByTestId("mock-echarts");
      expect(chart).toHaveStyle({ height: "300px" });
    });

    it("enables responsive width", () => {
      const mockData = createMockData(5);
      render(<TransactionsChart data={mockData} />);

      const chart = screen.getByTestId("mock-echarts");
      expect(chart).toHaveStyle({ width: "auto" });
    });
  });

  describe("Theme colours", () => {
    const themed = (shade: string) => ({
      "--color-chart-transactions": shade,
      "--color-danger-200": shade,
      "--color-success-200": shade,
      "--color-chart-rest": shade,
      "--color-chart-label": shade,
    });

    afterEach(() => {
      cleanup();
      document.documentElement.removeAttribute("data-theme");
    });

    it("paints every series, and the labels, from theme tokens", () => {
      stubThemeTokens(themed("oklch(100% 0 0)"));

      render(<TransactionsChart data={createMockData(3)} />);

      const { series } = lastOption();
      for (const serie of series) expect(serie.color).toBe("rgb(255, 255, 255)");
      expect(series[0]?.label?.color).toBe("rgb(255, 255, 255)");
    });

    it("follows a theme change on screen", async () => {
      const tokens = themed("#111111");
      stubThemeTokens(tokens);
      render(<TransactionsChart data={createMockData(3)} />);

      for (const token of Object.keys(tokens)) tokens[token as keyof typeof tokens] = "#222222";
      act(() => document.documentElement.setAttribute("data-theme", "dark"));

      await waitFor(() => expect(lastOption().series.map((serie) => serie.color)).toContain("#222222"));
      expect(lastOption().series.every((serie) => serie.color === "#222222")).toBe(true);
    });
  });

  describe("Series", () => {
    const namesAndData = () => lastOption().series.map(({ name, data }) => ({ name, data }));

    it("draws the transactions beside their errors, cached and rest with separate bars", () => {
      render(<TransactionsChart data={twoPoints} />);

      expect(namesAndData()).toEqual([
        { name: "transactions", data: [100, 200] },
        { name: "errors", data: [5, 20] },
        { name: "cached", data: [25, 50] },
        { name: "rest", data: [70, 130] },
      ]);
    });

    it("splits the transactions into errors, cached and successful with unified bars", () => {
      render(<TransactionsChart data={manyPoints} />);

      const alternating = (even: number, odd: number) => manyPoints.map((_, i) => (i % 2 === 0 ? even : odd));
      expect(namesAndData()).toEqual([
        { name: "errors", data: alternating(5, 20) },
        { name: "cached", data: alternating(25, 50) },
        { name: "successful", data: alternating(70, 130) },
      ]);
    });
  });

  describe("Tooltip", () => {
    const tooltipFormatter = () => {
      const calls = vi.mocked(ReactEChartsCore).mock.calls;
      const { tooltip } = calls[calls.length - 1]![0].option as {
        tooltip: { formatter: (params: unknown) => string };
      };
      return tooltip.formatter;
    };
    it("details the transactions of the hovered bar with separate bars", () => {
      render(<TransactionsChart data={twoPoints} />);

      expect(
        tooltipFormatter()([
          { name: "00:00", value: 100, dataIndex: 0 },
          { name: "00:00", value: 5, dataIndex: 0 },
          { name: "00:00", value: 25, dataIndex: 0 },
        ]),
      ).toBe(
        "<strong>00:00</strong><br/><small>Transactions: 100<br/>Cached: 25 (25.0%)<br/>Errors: 5 (5.0%)<br/></small>",
      );
    });

    it("details the transactions of the hovered bar with unified bars", () => {
      render(<TransactionsChart data={manyPoints} />);

      expect(tooltipFormatter()([{ name: "01:00", value: 1, dataIndex: 1 }])).toBe(
        "<strong>01:00</strong><br/><small>Transactions: 200<br/>Cached: 50 (25.0%)<br/>Errors: 20 (10.0%)<br/></small>",
      );
    });

    it("says so when the hovered bar has no data", () => {
      render(<TransactionsChart data={manyPoints} />);

      expect(tooltipFormatter()([{ name: "01:00", value: 1 }])).toBe(
        "<strong>01:00</strong><br/><small>No data available</small>",
      );
    });

    it("throws on a missing value with separate bars, as before", () => {
      render(<TransactionsChart data={twoPoints} />);

      expect(() => tooltipFormatter()([])).toThrow(TypeError);
    });
  });

  describe("Incomplete data", () => {
    const hour = (i: number) => new Date(Date.UTC(2026, 0, 1, i)).toISOString();
    const bucket = (i: number, extra: object = {}) =>
      ({ datetime: hour(i), count: 100, errors: 5, cached: 25, ...extra }) as OverviewTransaction;
    // Few buckets draw separate bars, many draw unified ones.
    const modes = [
      ["wide", 3],
      ["thin", 200],
    ] as const;
    const buckets = (length: number, flags: Record<number, object> = {}) =>
      Array.from({ length }, (_, i) => bucket(i, flags[i]));

    type Option = {
      series: Array<{ name: string; data: number[]; xAxisIndex?: number; itemStyle?: { decal?: { color?: string } } }>;
      tooltip: { confine?: boolean; formatter: (params: unknown) => string };
    };
    const option = () => lastOption() as unknown as Option;
    const draw = (data: OverviewTransaction[], timeRange?: string) => {
      cleanup();
      return render(<TransactionsChart data={data} timeRange={timeRange} />);
    };
    // The whole option, its functions compared by their source.
    const snapshot = () =>
      JSON.stringify(option(), (_, value) => (typeof value === "function" ? String(value) : value));

    const hover = (data: OverviewTransaction[], index: number) => {
      draw(data);
      const { count, errors, cached } = data[index] as OverviewTransaction;
      const values = data.length > 3 ? [errors, cached, count - errors - cached] : [count, errors, cached, 0];
      return option().tooltip.formatter(values.map((value) => ({ name: "00:00", value, dataIndex: index })));
    };
    const tooltipText = (html: string) => {
      const element = document.createElement("div");
      element.innerHTML = html.replaceAll("<br/>", "\n");
      return element.textContent;
    };
    const added = (data: OverviewTransaction[]) => {
      const lines = tooltipText(hover(data, 1)).split("Incomplete data: some traffic is missing.")[1];
      return lines?.split("\n").filter(Boolean);
    };

    afterEach(() => {
      cleanup();
      document.documentElement.removeAttribute("data-theme");
    });

    it.each(modes)("hatches the flagged buckets with %s bars, a count of 0 included", (_mode, length) => {
      stubThemeTokens({ "--color-chart-incomplete": "#123456" });

      draw(buckets(length, { 1: { partial: true }, 2: { partial: true, count: 0, errors: 0, cached: 0 } }));

      const hatch = option().series.at(-1);
      expect(hatch?.name).toBe("incomplete");
      expect(hatch?.data.slice(0, 4)).toEqual([0, 1, 1, ...(length > 3 ? [0] : [])]);
      expect(hatch?.itemStyle?.decal?.color).toBe("#123456");
      expect(screen.getByText("Incomplete data")).toBeInTheDocument();
    });

    it.each([
      ["missing", {}],
      ["null", { partial: null }],
      ["false", { partial: false }],
      ["a string", { partial: "true" }],
      ["a number", { partial: 1 }],
    ])("leaves the chart unchanged when the flag is %s", (_name, flag) => {
      for (const [, length] of modes) {
        const empty = { count: 0, errors: 0, cached: 0 };
        const plain = buckets(length, { 1: empty });
        const { container } = draw(plain);
        const before = { option: snapshot(), html: container.innerHTML, tooltip: hover(plain, 1) };

        const flagged = buckets(length, { 1: { ...empty, ...flag, dropped: { transactions: 3 } } });
        const after = draw(flagged);

        expect({ option: snapshot(), html: after.container.innerHTML, tooltip: hover(flagged, 1) }).toEqual(before);
        expect(screen.queryByText("Incomplete data")).not.toBeInTheDocument();
      }
    });

    it.each(modes)("keeps a flagged chart's tooltip from widening the page with %s bars", (_mode, length) => {
      const style = () => vi.mocked(ReactEChartsCore).mock.lastCall?.[0].style;

      draw(buckets(length));
      expect(style()).toBeUndefined();

      draw(buckets(length, { 1: { partial: true } }));
      expect(style()).toEqual({ contain: "layout" });
    });

    it.each(modes)("adds the sentence and the drop counts to the tooltip with %s bars", (_mode, length) => {
      const data = buckets(length, { 1: { partial: true, dropped: { transactions: 1240, messages: 2 } } });

      expect(tooltipText(hover(data, 1))).toContain("Transactions: 100\nCached: 25 (25.0%)\nErrors: 5 (5.0%)");
      expect(added(data)).toEqual(["Dropped transactions: 1,240", "Dropped messages: 2"]);
      expect(option().tooltip.confine).toBe(true);
    });

    it.each(modes)("leaves the tooltip of the other buckets as it was with %s bars", (_mode, length) => {
      const plain = hover(buckets(length), 0);

      expect(hover(buckets(length, { 1: { partial: true } }), 0)).toBe(plain);
    });

    it.each(modes)("says no transactions were recorded for a flagged count of 0 with %s bars", (_mode, length) => {
      const data = buckets(length, { 1: { partial: true, count: 0, errors: 0, cached: 0 } });

      expect(tooltipText(hover(data, 1))).toBe(
        "00:00\nNo transactions recordedIncomplete data: some traffic is missing.",
      );
    });

    it.each([
      ["missing", undefined],
      ["null", null],
      ["empty", {}],
      ["a string", "12"],
      ["a number", 12],
      ["an array", [12]],
      ["only invalid counts", { transactions: "12" }],
    ])("adds the sentence alone when the drop counts are %s", (_name, dropped) => {
      expect(added(buckets(3, { 1: { partial: true, dropped } }))).toEqual([]);
    });

    it.each([
      ["a string", "12"],
      ["null", null],
      ["an object", { total: 1 }],
      ["negative", -1],
      ["a fraction", 1.5],
      ["not a number", Number.NaN],
      ["infinite", Number.POSITIVE_INFINITY],
    ])("skips a count that is %s among valid ones", (_name, count) => {
      const data = buckets(3, { 1: { partial: true, dropped: { messages: count, transactions: 4 } } });

      expect(added(data)).toEqual(["Dropped transactions: 4"]);
    });

    it("skips a blank kind", () => {
      const data = buckets(3, { 1: { partial: true, dropped: { " ": 1, transactions: 4 } } });

      expect(added(data)).toEqual(["Dropped transactions: 4"]);
    });

    it("escapes the name of a kind", () => {
      const data = buckets(3, { 1: { partial: true, dropped: { '<img src=x onerror="alert(1)">': 4 } } });

      const html = hover(data, 1);

      expect(html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;</span>");
      expect(html).not.toContain("<img");
    });

    const kinds = (length: number, count = (i: number) => 100 - i) =>
      Object.fromEntries(Array.from({ length }, (_, i) => [`kind_${i}`, count(i)]));
    const withDropped = (dropped: object, length = 3, extra: object = {}) =>
      buckets(length, { 1: { partial: true, dropped, ...extra } });

    it.each(modes)("lists as many kinds as fit with %s bars", (_mode, length) => {
      const lines = added(withDropped(kinds(6), length));

      expect(lines).toHaveLength(6);
      expect(lines?.at(-1)).toBe("Dropped kind_5: 95");
    });

    it.each(modes)("says how many kinds are left out past that with %s bars", (_mode, length) => {
      expect(added(withDropped(kinds(7), length))).toEqual([
        "Dropped kind_0: 100",
        "Dropped kind_1: 99",
        "Dropped kind_2: 98",
        "Dropped kind_3: 97",
        "Dropped kind_4: 96",
        "and 2 more",
      ]);
    });

    it.each(modes)("bounds the list of a flagged count of 0 with %s bars", (_mode, length) => {
      const many = kinds(10_000, () => 1);
      const lines = added(withDropped(many, length, { count: 0, errors: 0, cached: 0 }));

      expect(lines).toHaveLength(6);
      expect(lines?.at(-1)).toBe("and 9,995 more");
    });

    it("keeps the largest counts, in the consumer's order, the earlier of two equal ones", () => {
      const dropped = { a: 1, b: 9, c: 3, d: 1, e: 8, f: 3, g: 3, h: 7 };

      expect(added(withDropped(dropped))).toEqual([
        "Dropped b: 9",
        "Dropped c: 3",
        "Dropped e: 8",
        "Dropped f: 3",
        "Dropped h: 7",
        "and 3 more",
      ]);
    });

    it("counts neither as a line nor as left out what is not a count by kind", () => {
      const invalid = { " ": 1, a: "2", b: -1, c: 1.5, d: null };

      expect(added(withDropped({ ...invalid, ...kinds(6) }))).toHaveLength(6);
      expect(added(withDropped({ ...invalid, ...kinds(7) }))?.at(-1)).toBe("and 2 more");
    });

    it("cuts a kind's name past what a line can show, without halving a character", () => {
      const fits = "k".repeat(100);

      expect(added(withDropped({ [fits]: 1 }))).toEqual([`Dropped ${fits}: 1`]);
      expect(added(withDropped({ ["k".repeat(3000)]: 1 }))).toEqual([`Dropped ${fits}…: 1`]);
      expect(added(withDropped({ ["🚦".repeat(100)]: 1 }))).toEqual([`Dropped ${"🚦".repeat(100)}: 1`]);
      expect(added(withDropped({ [`a${"🚦".repeat(3000)}`]: 1 }))).toEqual([`Dropped a${"🚦".repeat(99)}…: 1`]);
    });

    it("lays out every drop line the same, however short the name", () => {
      const html = hover(withDropped({ a: 1 }), 1);

      expect(html).toContain('<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">a</span>');
    });

    it("turns what would break the line of a kind's name into a space", () => {
      const data = withDropped({ "a\u2028b\u2029c\nd\te\u0085f": 1 });

      expect(added(data)).toEqual(["Dropped a b c d e f: 1"]);
    });

    it("escapes a name that is cut", () => {
      const html = hover(withDropped({ [`<img src=x onerror=alert(1)>${"<b>".repeat(100)}`]: 4 }), 1);

      expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;&lt;b&gt;");
      expect(html).not.toMatch(/<(img|b)\b/);
    });

    it("writes a count past the safe integers in scientific notation", () => {
      expect(added(withDropped({ a: Number.MAX_SAFE_INTEGER, b: 1e308 }))).toEqual([
        "Dropped a: 9,007,199,254,740,991",
        "Dropped b: 1E308",
      ]);
    });

    it("lists each flagged label once, as text", () => {
      const month = (value: string) => bucket(0, { datetime: value, partial: true });
      const data = [
        month("2026-11-10T12:00:00Z"),
        month("2026-12-10T12:00:00Z"),
        month("2026-12-11T12:00:00Z"),
        bucket(0, { datetime: "2027-01-10T12:00:00Z" }),
      ];

      const { container } = draw(data, "1y");

      expect(container).toHaveTextContent(/Incomplete data: Nov 2026, Dec 2026$/);
    });

    it("labels the flagged buckets like the axis with utcDays", () => {
      vi.stubEnv("TZ", "America/New_York");
      const data = [bucket(0, { datetime: "2026-12-10T00:00:00Z", partial: true })];

      const { container } = render(<TransactionsChart data={data} timeRange="1m" utcDays />);

      expect(container).toHaveTextContent("Incomplete data: Dec 10");
    });
  });

  describe("Edge Cases", () => {
    it("handles data with zero counts", () => {
      const mockData = [
        {
          datetime: "2024-01-01T00:00:00.000Z",
          count: 0,
          errors: 0,
          cached: 0,
        },
      ];

      render(<TransactionsChart data={mockData} />);

      const chart = screen.getByTestId("mock-echarts");
      expect(chart).toBeInTheDocument();
    });

    it("handles data with high error rates", () => {
      const mockData = [
        {
          datetime: "2024-01-01T00:00:00.000Z",
          count: 100,
          errors: 90, // 90% error rate
          cached: 5,
        },
      ];

      render(<TransactionsChart data={mockData} />);

      const chart = screen.getByTestId("mock-echarts");
      expect(chart).toBeInTheDocument();
    });

    it("handles data with errors exceeding total count", () => {
      const mockData = [
        {
          datetime: "2024-01-01T00:00:00.000Z",
          count: 50,
          errors: 100, // More errors than total
          cached: 20,
        },
      ];

      render(<TransactionsChart data={mockData} />);

      const chart = screen.getByTestId("mock-echarts");
      expect(chart).toBeInTheDocument();
    });
  });
});
