import type {
  ChartTooltipFormatter as ElementsChartTooltipFormatterType,
  SplitTooltipParams as ElementsSplitTooltipParams,
  SummaryPerformancesChartProps as ElementsSummaryPerformancesChartProps,
  ThinBarChartProps as ElementsThinBarChartProps,
  TooltipData as ElementsTooltipData,
  TransactionsChartProps as ElementsTransactionsChartProps,
  WideBarChartProps as ElementsWideBarChartProps,
} from "@msqd/lydia/Elements/Charts";
import {
  ChartTooltipFormatter as ElementsChartTooltipFormatter,
  SummaryPerformancesChart as ElementsSummaryPerformancesChart,
  TransactionsChart as ElementsTransactionsChart,
  createThinBarSeries as elementsCreateThinBarSeries,
  createWideBarSeries as elementsCreateWideBarSeries,
} from "@msqd/lydia/Elements/Charts";

/*
 * Old home of the domain-typed charts, kept until 1.0. The layer guard exempts this file by path
 * (src/layers.test.ts): remove both at 1.0.
 */

/** @deprecated Import from `@msqd/lydia/Elements/Charts` (or the package root) instead. */
export const TransactionsChart = ElementsTransactionsChart;
/** @deprecated Import from `@msqd/lydia/Elements/Charts` (or the package root) instead. */
export const SummaryPerformancesChart = ElementsSummaryPerformancesChart;
/** @deprecated Import from `@msqd/lydia/Elements/Charts` (or the package root) instead. */
export const createThinBarSeries = elementsCreateThinBarSeries;
/** @deprecated Import from `@msqd/lydia/Elements/Charts` (or the package root) instead. */
export const createWideBarSeries = elementsCreateWideBarSeries;
/** @deprecated Import from `@msqd/lydia/Elements/Charts` (or the package root) instead. */
export const ChartTooltipFormatter = ElementsChartTooltipFormatter;
/** @deprecated Import from `@msqd/lydia/Elements/Charts` (or the package root) instead. */
export type ChartTooltipFormatter = ElementsChartTooltipFormatterType;

// Interfaces stay interfaces, so a consumer's declaration merging keeps merging. A type-only re-export
// (`export type { X } from`) would resolve to the original declaration and lose the `@deprecated` tag,
// hence an empty extending interface.
/** @deprecated Import from `@msqd/lydia/Elements/Charts` (or the package root) instead. */
export interface TransactionsChartProps extends ElementsTransactionsChartProps {}
/** @deprecated Import from `@msqd/lydia/Elements/Charts` (or the package root) instead. */
export interface SummaryPerformancesChartProps extends ElementsSummaryPerformancesChartProps {}
/** @deprecated Import from `@msqd/lydia/Elements/Charts` (or the package root) instead. */
export interface ThinBarChartProps extends ElementsThinBarChartProps {}
/** @deprecated Import from `@msqd/lydia/Elements/Charts` (or the package root) instead. */
export interface WideBarChartProps extends ElementsWideBarChartProps {}
/** @deprecated Import from `@msqd/lydia/Elements/Charts` (or the package root) instead. */
export interface SplitTooltipParams extends ElementsSplitTooltipParams {}
/** @deprecated Import from `@msqd/lydia/Elements/Charts` (or the package root) instead. */
export interface TooltipData extends ElementsTooltipData {}
