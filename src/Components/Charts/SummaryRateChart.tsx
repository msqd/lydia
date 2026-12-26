import type { DefaultLabelFormatterCallbackParams } from "echarts";
import { BarChart } from "echarts/charts";
import { GridComponent, TooltipComponent } from "echarts/components";
import * as echarts from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import { useMemo } from "react";
import { defaultEchartOptions } from "../../Settings";
import { useResizedChart } from "./Hooks/useResizedChart";
import { useThemeColor } from "./Hooks/useThemeColors";
import { ChartBarCalculator } from "./Utils/ChartBarCalculator";
import { escapeTooltipHtml } from "./Utils/escapeTooltipHtml";
import { ReactEChartsCore } from "./Utils/ReactEChartsCore";
import { summaryChartSize } from "./Utils/summaryChartSize";
import { TimeFormatter } from "./Utils/TimeFormatter";

// Register the required components
echarts.use([BarChart, CanvasRenderer, GridComponent, TooltipComponent]);

export interface SummaryRateChartProps {
  data: { value: number; datetime: string }[];
  /** A CSS colour, or a theme token such as `--color-danger-200`, which follows theme changes. */
  color?: string;
  /** A 160px chart instead of 240px, for a narrow screen. */
  compact?: boolean;
}

// An axis tooltip receives one entry per series.
const tooltipFormatter = (params: DefaultLabelFormatterCallbackParams[]) => {
  const serie = params[0];
  if (!serie) throw new TypeError("An axis tooltip needs at least one series");
  let tooltipContent = `<strong>${escapeTooltipHtml(serie.name)}</strong><br/>`;
  tooltipContent += `<small>${escapeTooltipHtml(serie.value)}</small>`;
  return tooltipContent;
};

const chartPadding = { left: 20, right: 20 };

export const SummaryRateChart = ({ data, color, compact = false }: SummaryRateChartProps) => {
  const { height, top } = summaryChartSize(compact);
  const seriesColor = useThemeColor(color);
  const { containerRef, chartRef, dimensions } = useResizedChart({ defaultWidth: 300, padding: chartPadding });

  // Summary charts use 2px gaps, like thin bars.
  const { barWidth } = ChartBarCalculator.calculateBarSizing({
    dataLength: data.length,
    chartAreaWidth: dimensions.chartAreaWidth,
    gapWidth: 2,
    minBarWidth: 2,
    maxBarWidth: data.length > 30 ? 10 : 19,
  });

  const echartOptions = useMemo(
    () => ({
      ...defaultEchartOptions,
      grid: {
        ...defaultEchartOptions.grid,
        left: 8,
        right: 8,
        top,
        bottom: 24,
      },
      xAxis: {
        type: "category",
        data: data.map((x) => TimeFormatter.formatTick(x.datetime, "24h")),
      },
      yAxis: {
        type: "value",
        min: 0, // Ensure Y-axis starts from 0, no negative values
        axisLabel: { show: false },
      },
      tooltip: {
        ...defaultEchartOptions.tooltip,
        formatter: tooltipFormatter,
      },
      series: [
        {
          data: data.map((x) => x.value),
          type: "bar",
          barWidth: `${barWidth}px`,
          barGap: "2px", // 2px gap for summary charts
          smooth: false,
          symbol: "none",
          lineStyle: {
            width: 4,
          },
          color: seriesColor,
        },
      ],
    }),
    [data, seriesColor, barWidth, top],
  );

  return (
    <div ref={containerRef} style={{ width: "100%" }}>
      <ReactEChartsCore
        ref={chartRef}
        autoResize={false}
        echarts={echarts}
        option={echartOptions}
        notMerge={true}
        lazyUpdate={true}
        opts={{ height, width: "auto" }}
      />
    </div>
  );
};
