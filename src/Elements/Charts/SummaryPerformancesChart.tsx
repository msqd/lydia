import { useResizedChart } from "@msqd/lydia/Components/Charts/Hooks/useResizedChart";
import { useThemeColor, useThemeColors } from "@msqd/lydia/Components/Charts/Hooks/useThemeColors";
import { escapeTooltipHtml } from "@msqd/lydia/Components/Charts/Utils/escapeTooltipHtml";
import { ReactEChartsCore } from "@msqd/lydia/Components/Charts/Utils/ReactEChartsCore";
import { summaryChartSize } from "@msqd/lydia/Components/Charts/Utils/summaryChartSize";
import { TimeFormatter } from "@msqd/lydia/Components/Charts/Utils/TimeFormatter";
import { getTpdexRating, tpdexScale } from "@msqd/lydia/Models/Tpdex";
import type { DefaultLabelFormatterCallbackParams } from "echarts";
import { LineChart } from "echarts/charts";
import { GridComponent, TooltipComponent, VisualMapComponent } from "echarts/components";
import * as echarts from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import { useMemo } from "react";
import { defaultEchartOptions } from "../../Settings";

// Register the required components
echarts.use([LineChart, CanvasRenderer, GridComponent, TooltipComponent, VisualMapComponent]);

const tpdexTokens = Object.fromEntries(tpdexScale.map(({ label, token }) => [label, token]));

export interface SummaryPerformancesChartProps {
  data: { value: number; datetime: string }[];
  /** A 160px chart without the legend of the ratings, for a narrow screen. The tooltip still names them. */
  compact?: boolean;
}

// An axis tooltip receives one entry per series; ECharts types a value as any data item, this series holds numbers.
const tooltipFormatter = (params: DefaultLabelFormatterCallbackParams[]) => {
  const tpdexSerie = params[0];
  if (!tpdexSerie) throw new TypeError("An axis tooltip needs at least one series");
  let tooltipContent = `<strong>${escapeTooltipHtml(tpdexSerie.name)}</strong><br/>`;
  const rating = getTpdexRating(tpdexSerie.value as number);
  tooltipContent += `<small>Average TPDEX: ${escapeTooltipHtml(tpdexSerie.value)} (${rating.label})</small>`;
  return tooltipContent;
};

export const SummaryPerformancesChart = ({ data, compact = false }: SummaryPerformancesChartProps) => {
  const { height, top } = summaryChartSize(compact);
  const { containerRef, chartRef } = useResizedChart();
  const colors = useThemeColors(tpdexTokens);
  const outOfRangeColor = useThemeColor("--color-chart-out-of-range");

  const echartOptions = useMemo(
    () => ({
      ...defaultEchartOptions,
      grid: {
        ...defaultEchartOptions.grid,
        left: 8,
        // The room of the legend.
        right: compact ? 8 : 64,
        top,
        bottom: 24,
      },
      xAxis: {
        type: "category",
        data: data.map((x) => TimeFormatter.formatTick(x.datetime, "24h")),
      },
      yAxis: {
        type: "value",
        min: 0,
        max: 100,
        axisLabel: { show: false },
      },
      tooltip: {
        ...defaultEchartOptions.tooltip,
        formatter: tooltipFormatter,
      },
      series: [
        {
          data: data.map((x) => x.value),
          type: "line",
          smooth: true,
          symbol: "none",
          lineStyle: {
            width: 4,
          },
        },
      ],
      visualMap: {
        show: !compact,
        bottom: 4,
        right: 4,
        pieces: tpdexScale.map((scale, i) => {
          const above = tpdexScale[i - 1];
          if (!above) {
            // First item (A++): from its threshold to 100
            return {
              label: scale.label,
              gte: scale.threshold,
              color: colors[scale.label],
            };
          } else if (i === tpdexScale.length - 1) {
            // Last item (G): from 0 to previous threshold
            return {
              label: scale.label,
              lt: above.threshold,
              gte: 0,
              color: colors[scale.label],
            };
          } else {
            // Middle items: between thresholds
            return {
              label: scale.label,
              lt: above.threshold,
              gte: scale.threshold,
              color: colors[scale.label],
            };
          }
        }),
        outOfRange: {
          color: outOfRangeColor,
        },
      },
    }),
    [data, colors, outOfRangeColor, compact, top],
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
