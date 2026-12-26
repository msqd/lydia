import { stubThemeTokens } from "@msqd/lydia/Components/Utilities/Testing";
import { HOSTILE_MARKUP } from "@msqd/lydia/hostileInputs.test-utils";
import { tpdexScale } from "@msqd/lydia/Models/Tpdex";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import ReactEChartsCore from "echarts-for-react/lib/core.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SummaryPerformancesChart } from "./SummaryPerformancesChart";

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

describe("SummaryPerformancesChart", () => {
  const mockData = [
    { value: 95, datetime: "2025-06-04T10:00:00Z" },
    { value: 90, datetime: "2025-06-04T10:05:00Z" },
    { value: 85, datetime: "2025-06-04T10:10:00Z" },
  ];

  it("renders the chart component", () => {
    render(<SummaryPerformancesChart data={mockData} />);

    const chart = screen.getByTestId("mock-echarts");
    expect(chart).toBeInTheDocument();
    expect(chart).toHaveTextContent("Chart Mock");
  });

  it("labels the x axis with the time of each point", () => {
    render(<SummaryPerformancesChart data={mockData} />);

    const calls = vi.mocked(ReactEChartsCore).mock.calls;
    const option = calls[calls.length - 1]![0].option as { xAxis: { data: string[] } };
    // Some ICU versions put a narrow no-break space before AM.
    expect(option.xAxis.data.map((label) => label.replace(/\u202f/g, " "))).toEqual([
      "10:00 AM",
      "10:05 AM",
      "10:10 AM",
    ]);
  });

  describe("layout", () => {
    const lastProps = () => vi.mocked(ReactEChartsCore).mock.lastCall![0];

    it("is 240px high with the legend of the ratings beside the plot", () => {
      render(<SummaryPerformancesChart data={mockData} />);

      expect(lastProps().opts).toEqual({ height: 240, width: "auto" });
      expect(lastProps().option).toMatchObject({ grid: { top: 64, right: 64 }, visualMap: { show: true } });
    });

    it("is 160px high without the legend when compact, keeping the colours", () => {
      render(<SummaryPerformancesChart data={mockData} compact />);

      expect(lastProps().opts).toEqual({ height: 160, width: "auto" });
      expect(lastProps().option).toMatchObject({ grid: { top: 48, right: 8 }, visualMap: { show: false } });
      expect((lastProps().option as { visualMap: { pieces: unknown[] } }).visualMap.pieces).toHaveLength(
        tpdexScale.length,
      );
    });
  });

  describe("colours", () => {
    const lastVisualMap = () => {
      const calls = vi.mocked(ReactEChartsCore).mock.calls;
      return (calls[calls.length - 1]![0].option as { visualMap: { outOfRange: { color: string } } }).visualMap;
    };

    const lastPieces = () => {
      const calls = vi.mocked(ReactEChartsCore).mock.calls;
      const option = calls[calls.length - 1]![0].option as { visualMap: { pieces: Array<{ color: string }> } };
      return option.visualMap.pieces;
    };

    afterEach(() => {
      cleanup();
      document.documentElement.removeAttribute("data-theme");
    });

    it("paints each TPDEX piece with its rating's theme token", () => {
      stubThemeTokens(Object.fromEntries(tpdexScale.map(({ token }, i) => [token, `#0${i}0000`])));

      render(<SummaryPerformancesChart data={mockData} />);

      expect(lastPieces().map((piece) => piece.color)).toEqual(tpdexScale.map((_, i) => `#0${i}0000`));
    });

    it("converts oklch tokens, which ECharts cannot parse", () => {
      stubThemeTokens(Object.fromEntries(tpdexScale.map(({ token }) => [token, "oklch(100% 0 0)"])));

      render(<SummaryPerformancesChart data={mockData} />);

      for (const piece of lastPieces()) expect(piece.color).toBe("rgb(255, 255, 255)");
    });

    it("paints out-of-range values with the out-of-range chart token", () => {
      stubThemeTokens({ "--color-chart-out-of-range": "#123456" });

      render(<SummaryPerformancesChart data={mockData} />);

      expect(lastVisualMap().outOfRange.color).toBe("#123456");
    });

    it("follows a theme change on screen", async () => {
      const tokens = Object.fromEntries(tpdexScale.map(({ token }) => [token, "#111111"]));
      stubThemeTokens(tokens);
      render(<SummaryPerformancesChart data={mockData} />);

      for (const { token } of tpdexScale) tokens[token] = "#222222";
      act(() => document.documentElement.setAttribute("data-theme", "dark"));

      await waitFor(() => expect(lastPieces()[0]?.color).toBe("#222222"));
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

    it("shows the name, the value and the TPDEX rating of the first series", () => {
      render(<SummaryPerformancesChart data={mockData} />);

      expect(
        tooltipFormatter()([
          { name: "10:05", value: 95 },
          { name: "ignored", value: 1 },
        ]),
      ).toBe("<strong>10:05</strong><br/><small>Average TPDEX: 95 (A)</small>");
    });

    it("throws on an empty series list, as before", () => {
      render(<SummaryPerformancesChart data={mockData} />);

      expect(() => tooltipFormatter()([])).toThrow(TypeError);
    });

    it("rates a missing value as the last rating, as before", () => {
      render(<SummaryPerformancesChart data={mockData} />);

      expect(tooltipFormatter()([{ name: "10:05" }])).toBe(
        "<strong>10:05</strong><br/><small>Average TPDEX: undefined (G)</small>",
      );
    });

    it.each(HOSTILE_MARKUP)("escapes the name and the value %j", (hostile) => {
      render(<SummaryPerformancesChart data={mockData} />);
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
