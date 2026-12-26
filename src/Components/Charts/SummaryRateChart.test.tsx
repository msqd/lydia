import { HOSTILE_MARKUP } from "@msqd/lydia/hostileInputs.test-utils";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import ReactEChartsCore from "echarts-for-react/lib/core.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { stubThemeTokens } from "../Utilities/Testing";
import { SummaryRateChart } from "./SummaryRateChart";

// ECharts renders to a canvas, which jsdom does not provide. This is an environment boundary
// rather than a design-system component, so it stays mocked. See Testing.mdx, What to mock.
vi.mock("echarts-for-react/lib/core.js", () => ({
  default: vi.fn().mockImplementation(({ opts }) => (
    <div data-testid="mock-echarts" style={{ height: opts.height, width: opts.width }}>
      Chart Mock
    </div>
  )),
}));

// The assertions read formatted text: pin its locale, whatever the machine's.
vi.mock("@msqd/lydia/Models/Formatting", async (importOriginal) => {
  const { pinFormattingLocale } = await import("@msqd/lydia/Models/Formatting.test-utils");
  return pinFormattingLocale(await importOriginal<typeof import("@msqd/lydia/Models/Formatting")>(), "en-US");
});

describe("SummaryRateChart", () => {
  const createMockData = (count: number) => {
    return Array.from({ length: count }, (_, i) => ({
      value: 10 + ((i * 37) % 100),
      datetime: new Date(Date.UTC(2025, 5, 4, 10, i * 5)).toISOString(), // 5-minute intervals
    }));
  };

  describe("Basic Rendering", () => {
    it("renders the chart component", () => {
      const mockData = createMockData(3);
      render(<SummaryRateChart data={mockData} />);

      const chart = screen.getByTestId("mock-echarts");
      expect(chart).toBeInTheDocument();
      expect(chart).toHaveTextContent("Chart Mock");
    });

    it("accepts optional color prop", () => {
      const mockData = createMockData(3);
      render(<SummaryRateChart data={mockData} color="#ff5500" />);

      const chart = screen.getByTestId("mock-echarts");
      expect(chart).toBeInTheDocument();
    });

    it("creates chart with wrapper div for responsive behavior", () => {
      const mockData = createMockData(3);
      const { container } = render(<SummaryRateChart data={mockData} />);

      // Should have a wrapper div with 100% width to enable container width detection
      const wrapper = container.firstChild as HTMLElement;
      expect(wrapper).toHaveStyle({ width: "100%" });
    });

    it("handles empty data without crashing", () => {
      render(<SummaryRateChart data={[]} />);

      const chart = screen.getByTestId("mock-echarts");
      expect(chart).toBeInTheDocument();
    });
  });

  describe("Chart Configuration", () => {
    it("sets correct chart height for summary charts", () => {
      const mockData = createMockData(5);
      render(<SummaryRateChart data={mockData} />);

      const chart = screen.getByTestId("mock-echarts");
      expect(chart).toHaveStyle({ height: "240px" });
    });

    it("is 160px high when compact, the plot starting 48px down", () => {
      render(<SummaryRateChart data={createMockData(5)} compact />);

      const [props] = vi.mocked(ReactEChartsCore).mock.lastCall!;
      expect(props.opts).toEqual({ height: 160, width: "auto" });
      expect(props.option).toMatchObject({ grid: { top: 48, bottom: 24, left: 8, right: 8 } });
    });

    it("leaves 64px above the plot when not compact", () => {
      render(<SummaryRateChart data={createMockData(5)} />);

      expect(vi.mocked(ReactEChartsCore).mock.lastCall![0].option).toMatchObject({ grid: { top: 64 } });
    });

    it("enables responsive width", () => {
      const mockData = createMockData(5);
      render(<SummaryRateChart data={mockData} />);

      const chart = screen.getByTestId("mock-echarts");
      expect(chart).toHaveStyle({ width: "auto" });
    });
  });

  describe("Responsive Features", () => {
    it("renders successfully with different data sizes", () => {
      const dataSizes = [1, 5, 15, 30, 50];

      dataSizes.forEach((size) => {
        const mockData = createMockData(size);
        const { unmount } = render(<SummaryRateChart data={mockData} />);

        const chart = screen.getByTestId("mock-echarts");
        expect(chart).toBeInTheDocument();

        unmount();
      });
    });

    it("handles data density variations", () => {
      // Test sparse data (few points)
      const sparseData = createMockData(3);
      const { unmount: unmountSparse } = render(<SummaryRateChart data={sparseData} />);

      let chart = screen.getByTestId("mock-echarts");
      expect(chart).toBeInTheDocument();
      unmountSparse();

      // Test dense data (many points)
      const denseData = createMockData(60);
      const { unmount: unmountDense } = render(<SummaryRateChart data={denseData} />);

      chart = screen.getByTestId("mock-echarts");
      expect(chart).toBeInTheDocument();
      unmountDense();
    });
  });

  describe("Data Handling", () => {
    it("handles different value ranges", () => {
      const testData = [
        { value: 0, datetime: "2025-06-04T10:00:00Z" },
        { value: 50, datetime: "2025-06-04T10:05:00Z" },
        { value: 100, datetime: "2025-06-04T10:10:00Z" },
      ];

      render(<SummaryRateChart data={testData} />);

      const chart = screen.getByTestId("mock-echarts");
      expect(chart).toBeInTheDocument();
    });

    it("handles extreme values", () => {
      const extremeData = [
        { value: 0, datetime: "2025-06-04T10:00:00Z" },
        { value: 999999, datetime: "2025-06-04T10:05:00Z" },
      ];

      render(<SummaryRateChart data={extremeData} />);

      const chart = screen.getByTestId("mock-echarts");
      expect(chart).toBeInTheDocument();
    });

    it("handles negative values gracefully", () => {
      const negativeData = [
        { value: -10, datetime: "2025-06-04T10:00:00Z" },
        { value: 20, datetime: "2025-06-04T10:05:00Z" },
      ];

      render(<SummaryRateChart data={negativeData} />);

      const chart = screen.getByTestId("mock-echarts");
      expect(chart).toBeInTheDocument();
    });
  });

  describe("Pinned output", () => {
    const lastOption = () => {
      const calls = vi.mocked(ReactEChartsCore).mock.calls;
      return calls[calls.length - 1]![0].option as {
        series: Array<{ barWidth: string }>;
        xAxis: { data: string[] };
      };
    };

    // jsdom lays nothing out, so the chart measures 0 and falls back to 300px wide, a 260px area.
    it.each([
      [3, "19px"],
      [20, "11px"],
      [60, "2px"],
    ])("sizes the bars of %i points at %s", (count, barWidth) => {
      render(<SummaryRateChart data={createMockData(count)} />);

      expect(lastOption().series[0]?.barWidth).toBe(barWidth);
    });

    it("labels the x axis with the time of each point", () => {
      render(<SummaryRateChart data={[{ value: 1, datetime: "2025-06-04T10:05:00Z" }]} />);

      // Some ICU versions put a narrow no-break space before AM.
      expect(lastOption().xAxis.data.map((label) => label.replace(/\u202f/g, " "))).toEqual(["10:05 AM"]);
    });
  });

  describe("Colour", () => {
    const seriesColor = () => {
      const calls = vi.mocked(ReactEChartsCore).mock.calls;
      const option = calls[calls.length - 1]![0].option as { series: Array<{ color?: string }> };
      return option.series[0]?.color;
    };

    afterEach(() => {
      cleanup();
      document.documentElement.removeAttribute("data-theme");
    });

    it("resolves a theme token, converting oklch", () => {
      stubThemeTokens({ "--color-danger-200": "oklch(100% 0 0)" });

      render(<SummaryRateChart data={createMockData(3)} color="--color-danger-200" />);

      expect(seriesColor()).toBe("rgb(255, 255, 255)");
    });

    it("keeps a literal colour untouched", () => {
      render(<SummaryRateChart data={createMockData(3)} color="#ff5500" />);

      expect(seriesColor()).toBe("#ff5500");
    });

    it("follows a theme change on screen", async () => {
      const tokens = { "--color-danger-200": "#111111" };
      stubThemeTokens(tokens);
      render(<SummaryRateChart data={createMockData(3)} color="--color-danger-200" />);

      tokens["--color-danger-200"] = "#222222";
      act(() => document.documentElement.setAttribute("data-theme", "dark"));

      await waitFor(() => expect(seriesColor()).toBe("#222222"));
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

    it("shows the name and the value of the first series", () => {
      render(<SummaryRateChart data={createMockData(3)} />);

      expect(
        tooltipFormatter()([
          { name: "10:05", value: 42 },
          { name: "ignored", value: 1 },
        ]),
      ).toBe("<strong>10:05</strong><br/><small>42</small>");
    });

    it("throws on an empty series list, as before", () => {
      render(<SummaryRateChart data={createMockData(3)} />);

      expect(() => tooltipFormatter()([])).toThrow(TypeError);
    });

    it("reads a missing value as undefined, as before", () => {
      render(<SummaryRateChart data={createMockData(3)} />);

      expect(tooltipFormatter()([{ name: "10:05" }])).toBe("<strong>10:05</strong><br/><small>undefined</small>");
    });

    it.each(HOSTILE_MARKUP)("escapes the name and the value %j", (hostile) => {
      render(<SummaryRateChart data={createMockData(3)} />);
      const calls = vi.mocked(ReactEChartsCore).mock.calls;
      const { tooltip } = calls[calls.length - 1]![0].option as {
        tooltip: { formatter: (params: unknown[]) => string };
      };
      const html = tooltip.formatter([{ name: hostile, value: hostile }]);

      expect(html).toContain(`&lt;${hostile.slice(1, hostile.search(/[ >]/))}`);
      expect(html).not.toContain("<img");
      expect(html).not.toContain("<script");
    });
  });
});
