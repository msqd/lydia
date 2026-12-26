import { useResizedChart } from "@msqd/lydia/Components/Charts/Hooks/useResizedChart";
import { useThemeColor, useThemeColors } from "@msqd/lydia/Components/Charts/Hooks/useThemeColors";
import { ChartBarCalculator } from "@msqd/lydia/Components/Charts/Utils/ChartBarCalculator";
import { chartColorTokens } from "@msqd/lydia/Components/Charts/Utils/ChartColors";
import { ReactEChartsCore } from "@msqd/lydia/Components/Charts/Utils/ReactEChartsCore";
import { TimeFormatter } from "@msqd/lydia/Components/Charts/Utils/TimeFormatter";
import type { OverviewTransaction } from "@msqd/lydia/Models";
import { formatCount } from "@msqd/lydia/Models/Formatting";
import type { DefaultLabelFormatterCallbackParams } from "echarts";
import { BarChart } from "echarts/charts";
import { GridComponent, TooltipComponent } from "echarts/components";
import * as echarts from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import { useMemo } from "react";
import { defaultEchartOptions } from "../../Settings";
import { ChartTooltipFormatter, type SplitTooltipParams } from "./ChartTooltipFormatter";
import {
  createHatchColumns,
  formatIncompleteTooltip,
  hatchToken,
  IncompleteLegend,
  incompleteLabels,
  isIncomplete,
} from "./IncompleteData";
import { createThinBarSeries } from "./ThinBarChart";
import { createWideBarSeries } from "./WideBarChart";

// Register the required components
echarts.use([BarChart, CanvasRenderer, GridComponent, TooltipComponent]);

export interface TransactionsChartProps {
  data: Array<OverviewTransaction>;
  timeRange?: string;
  /**
   * Labels the day and month buckets (`7d`, `1m`, `1y`) in UTC, for data whose days start at midnight UTC;
   * a `datetime` with a time needs `Z` or an offset.
   */
  utcDays?: boolean;
}

const labelOption = {
  show: true,
  rotate: 90,
  formatter: ({ value }: { value?: unknown }) => formatCount(typeof value === "number" ? value : undefined),
  fontSize: 12,
  rich: {
    name: {},
  },
};

export const TransactionsChart = ({ data, timeRange, utcDays }: TransactionsChartProps) => {
  const { containerRef, chartRef, dimensions } = useResizedChart({
    defaultWidth: 600,
    defaultHeight: 300,
    padding: { left: 40, right: 40, top: 20, bottom: 40 },
  });

  const colors = useThemeColors(chartColorTokens);
  const hatchColor = useThemeColor(hatchToken);

  const echartOptions = useMemo(() => {
    // Calculate responsive configuration using chart dimensions
    const barConfig = ChartBarCalculator.calculateBarConfig({
      dataLength: data.length,
      chartAreaWidth: dimensions.chartAreaWidth,
      containerWidth: dimensions.containerWidth,
    });

    // Create series based on bar configuration
    const createSeries = () => {
      if (barConfig.useSplitBars) {
        return createWideBarSeries({ data, barConfig, labelOption: { ...labelOption, color: colors.label }, colors });
      } else {
        return createThinBarSeries({ data, barConfig, colors });
      }
    };

    const categories = data.map((x) => TimeFormatter.formatTick(x.datetime, timeRange, undefined, utcDays));
    const formatter = barConfig.useSplitBars
      ? ChartTooltipFormatter.formatSplitBarsTooltip
      : // ECharts types a value as any data item, these series hold numbers.
        (params: DefaultLabelFormatterCallbackParams[]) =>
          ChartTooltipFormatter.formatUnifiedBarsTooltip(params as SplitTooltipParams[], data);

    const option = {
      ...defaultEchartOptions,
      xAxis: { type: "category", data: categories },
      yAxis: { type: "value", min: 0 },
      tooltip: { ...defaultEchartOptions.tooltip, formatter },
      series: createSeries(),
    };

    // A chart with nothing flagged keeps the option above, untouched.
    if (!data.some(isIncomplete)) return option;

    const hatch = createHatchColumns(data, categories, hatchColor);

    return {
      ...option,
      xAxis: [option.xAxis, hatch.xAxis],
      yAxis: [option.yAxis, hatch.yAxis],
      tooltip: {
        ...option.tooltip,
        // The added lines make the tooltip tall and wide enough to leave a narrow chart.
        confine: true,
        formatter: (params: DefaultLabelFormatterCallbackParams[] & SplitTooltipParams[]) => {
          const tooltip = formatter(params);
          const [first] = params;
          const bucket = data[first?.dataIndex ?? -1];
          return first && bucket && isIncomplete(bucket)
            ? formatIncompleteTooltip(first.name, bucket, tooltip)
            : tooltip;
        },
      },
      // Last: the split bars' formatter reads its series by position.
      series: [...option.series, hatch.series],
    };
  }, [data, timeRange, utcDays, dimensions.chartAreaWidth, dimensions.containerWidth, colors, hatchColor]);

  return (
    <div ref={containerRef} style={{ width: "100%" }}>
      <ReactEChartsCore
        ref={chartRef}
        autoResize={false}
        echarts={echarts}
        option={echartOptions}
        notMerge={true}
        lazyUpdate={true}
        opts={{ height: 300, width: "auto" }}
        // WebKit keeps the overflow of the tooltip's first position, the chart's centre, after `confine` has moved it,
        // and the page widens on a phone. Layout containment keeps it from the page, and clips nothing.
        {...(data.some(isIncomplete) && { style: { contain: "layout" } })}
      />
      <IncompleteLegend labels={incompleteLabels(data, timeRange, utcDays)} />
    </div>
  );
};
