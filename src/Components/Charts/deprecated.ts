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

// Interfaces stay interfaces, so a consumer's augmentation through the old path still compiles (an alias would not
// merge) and stays flagged: an empty extending interface keeps the `@deprecated` tag, which a type-only
// re-export (`export type { X } from`) would lose.
// An augmentation through this old path merges into the deprecated subinterface only. It does not reach the
// props the component reads: augment `@msqd/lydia/Elements/Charts` for that.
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
