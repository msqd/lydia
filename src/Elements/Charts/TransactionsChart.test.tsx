import { restoreThemeTokens, stubThemeTokens } from "@msqd/lydia/Components/Utilities/Testing";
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

// Mock ResizeObserver
class MockResizeObserver {
  observe = vi.fn();
  disconnect = vi.fn();
  unobserve = vi.fn();
}
global.ResizeObserver = MockResizeObserver as any;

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
  const manyPoints = Array.from({ length: 200 }, (_, i) => ({ ...twoPoints[i % 2] }));

  const lastOption = () => {
    const calls = vi.mocked(ReactEChartsCore).mock.calls;
    return calls[calls.length - 1][0].option as {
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
      restoreThemeTokens();
      cleanup();
      document.documentElement.removeAttribute("data-theme");
    });

    it("paints every series, and the labels, from theme tokens", () => {
      stubThemeTokens(themed("oklch(100% 0 0)"));

      render(<TransactionsChart data={createMockData(3)} />);

      const { series } = lastOption();
      for (const serie of series) expect(serie.color).toBe("rgb(255, 255, 255)");
      expect(series[0].label?.color).toBe("rgb(255, 255, 255)");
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
      const { tooltip } = calls[calls.length - 1][0].option as {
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
