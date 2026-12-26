import { useEffect, useLayoutEffect, useRef } from "react";
import type { ReactEChartsCore } from "../Utils/ReactEChartsCore";
import { type UseChartDimensionsOptions, useChartDimensions } from "./useChartDimensions";

/**
 * The dimensions of a chart's container, and the resize of the chart that follows them. The chart turns
 * `autoResize` off: echarts-for-react's own sensor resizes the height to its container's 300 px default.
 */
export function useResizedChart(options?: Omit<UseChartDimensionsOptions, "debounceMs">) {
  // 60 ms, the delay of the sensor this replaces.
  const { containerRef, dimensions } = useChartDimensions({ ...options, debounceMs: 60 });
  const chartRef = useRef<InstanceType<typeof ReactEChartsCore>>(null);

  // On unmount, and before drawing again when `opts` change, echarts-for-react clears its sensor. With `autoResize` off
  // there is none: `size-sensor`, before 1.0.3, then creates one, throws, and keeps the chart's element for good. Only
  // the ECharts instance has to go.
  useLayoutEffect(() => {
    const chart = chartRef.current;
    // `dispose` is private in the library's types; its unmount and its redraw both go through it.
    if (chart) Object.assign(chart, { dispose: () => chart.getEchartsInstance()?.dispose() });
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new `dimensions` object is what triggers the resize.
  useEffect(() => {
    const chart = chartRef.current?.getEchartsInstance();
    const width = chart?.getDom().clientWidth;
    // Nothing on mount, which would cut the first animation, nor while hidden.
    if (width && width !== chart?.getWidth()) chart?.resize();
  }, [dimensions]);

  return { containerRef, chartRef, dimensions };
}
