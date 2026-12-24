import { escapeTooltipHtml } from "@msqd/lydia/Components/Charts/Utils/escapeTooltipHtml";
import type { OverviewTransaction } from "@msqd/lydia/Models";
import { formatCount, formatPercent } from "@msqd/lydia/Models/Formatting";

export interface TooltipData {
  count: number;
  errors: number;
  cached: number;
  name: string;
}

export interface SplitTooltipParams {
  name: string;
  value: number;
  dataIndex?: number;
}

/**
 * Utility class for formatting chart tooltips with consistent styling and calculations
 */
export class ChartTooltipFormatter {
  /**
   * Format percentage with consistent styling
   */
  private static formatPercentage(numerator: number, denominator: number): string {
    if (!denominator) return "n/a";
    return formatPercent(numerator / denominator);
  }

  /**
   * The Transactions / Cached / Errors block shared by every tooltip
   */
  private static formatBreakdown({ count, cached, errors }: Omit<TooltipData, "name">): string {
    const errorRate = ChartTooltipFormatter.formatPercentage(errors, count);
    const cachedRate = ChartTooltipFormatter.formatPercentage(cached, count);

    return (
      `<small>Transactions: ${escapeTooltipHtml(formatCount(count))}<br/>` +
      `Cached: ${escapeTooltipHtml(formatCount(cached))} (${cachedRate})<br/>` +
      `Errors: ${escapeTooltipHtml(formatCount(errors))} (${errorRate})<br/>` +
      "</small>"
    );
  }

  /**
   * Create tooltip content for split bar charts (wide bars with separate error/cached bars)
   *
   * @returns HTML, with every interpolated input escaped
   */
  static formatSplitBarsTooltip(params: SplitTooltipParams[]): string {
    const [countSerie, errorsSerie, cachedSerie] = params;
    if (!countSerie) throw new TypeError("An axis tooltip needs at least one series");

    return ChartTooltipFormatter.formatTooltipFromData({
      name: countSerie.name,
      count: countSerie.value,
      errors: errorsSerie?.value || 0,
      cached: cachedSerie?.value || 0,
    });
  }

  /**
   * Create tooltip content for unified bar charts (stacked bars)
   *
   * @returns HTML, with every interpolated input escaped
   */
  static formatUnifiedBarsTooltip(params: SplitTooltipParams[], data: OverviewTransaction[]): string {
    const [first] = params;
    const dataIndex = first?.dataIndex;
    const point = dataIndex === undefined ? undefined : data[dataIndex];
    if (!first || !point) {
      return `<strong>${escapeTooltipHtml(first?.name || "Unknown")}</strong><br/><small>No data available</small>`;
    }

    const { count, errors, cached } = point;

    return `<strong>${escapeTooltipHtml(first.name)}</strong><br/>${ChartTooltipFormatter.formatBreakdown({ count, errors, cached })}`;
  }

  /**
   * Create tooltip content from transaction data directly
   *
   * @returns HTML, with every interpolated input escaped
   */
  static formatTooltipFromData({ count, errors, cached, name }: TooltipData): string {
    const header = `<strong>${escapeTooltipHtml(name)}</strong><br/>`;

    return count
      ? header + ChartTooltipFormatter.formatBreakdown({ count, errors, cached })
      : `${header}<small>No transactions</small>`;
  }
}
