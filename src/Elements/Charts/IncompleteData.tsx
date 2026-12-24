import { escapeTooltipHtml } from "@msqd/lydia/Components/Charts/Utils/escapeTooltipHtml";
import { TimeFormatter } from "@msqd/lydia/Components/Charts/Utils/TimeFormatter";
import type { OverviewTransaction } from "@msqd/lydia/Models";
import { formatCount } from "@msqd/lydia/Models/Formatting";

/** The theme token of the hatch, for the chart and its legend. */
export const hatchToken = "--color-chart-incomplete";

/** `partial` comes from the consumer: only `true` flags a bucket. */
export const isIncomplete = (bucket: OverviewTransaction | undefined): boolean => bucket?.partial === true;

/** The `Dropped <kind>: <count>` lines. `dropped` comes from the consumer: what is not a count by kind is left out. */
function formatDropped(dropped: unknown): string {
  if (typeof dropped !== "object" || dropped === null || Array.isArray(dropped)) return "";

  return Object.entries(dropped)
    .filter(([kind, count]) => kind.trim() !== "" && Number.isInteger(count) && count >= 0)
    .map(([kind, count]) => `<br/>Dropped ${escapeTooltipHtml(kind)}: ${escapeTooltipHtml(formatCount(count))}`)
    .join("");
}

/**
 * The tooltip of a flagged bucket: `tooltip` is the one it would have unflagged.
 *
 * @returns HTML, with every interpolated input escaped
 */
export function formatIncompleteTooltip(name: string, bucket: OverviewTransaction, tooltip: string): string {
  const body =
    bucket.count === 0
      ? `<strong>${escapeTooltipHtml(name)}</strong><br/><small>No transactions recorded</small>`
      : tooltip;

  // A long kind wraps instead of widening the tooltip past the chart. `max-content` keeps the width the same
  // wherever ECharts places the tooltip.
  return (
    `${body}<hr style="margin:4px 0;border:0;border-top:1px solid #e5e7eb"/>` +
    '<div style="width:max-content;max-width:15rem;white-space:normal;overflow-wrap:anywhere">' +
    `<small><strong>Incomplete data: some traffic is missing.</strong>${formatDropped(bucket.dropped)}</small></div>`
  );
}

/**
 * A full-height hatched column behind each flagged bucket, whatever its count: the same categories on a second,
 * hidden pair of axes. Its axis has no pointer, which keeps the series out of the tooltip's params.
 */
export function createHatchColumns(data: OverviewTransaction[], categories: string[], color: string | undefined) {
  return {
    xAxis: { type: "category", data: categories, show: false, axisPointer: { show: false } },
    yAxis: { type: "value", min: 0, max: 1, show: false },
    series: {
      name: "incomplete",
      type: "bar",
      xAxisIndex: 1,
      yAxisIndex: 1,
      barWidth: "100%",
      // Behind the bars and in front of the grid lines.
      z: 1,
      silent: true,
      data: data.map((bucket) => (isIncomplete(bucket) ? 1 : 0)),
      itemStyle: {
        color: "transparent",
        decal: { symbol: "rect", color, dashArrayX: [1, 0], dashArrayY: [1, 5], rotation: -Math.PI / 4 },
      },
    },
  };
}

/**
 * The legend under the chart, in line with the plot. A screen reader also gets the flagged buckets, each label once.
 * Nothing when no bucket is flagged.
 */
export function IncompleteLegend({ labels }: { labels: string[] }) {
  if (labels.length === 0) return null;

  return (
    <p className="mt-2 flex items-center gap-2 pl-20 text-xs font-normal text-gray-600">
      <span
        aria-hidden="true"
        className="h-3 w-4 shrink-0 ring-1 ring-chart-incomplete ring-inset"
        style={{
          backgroundImage: `repeating-linear-gradient(135deg, var(${hatchToken}) 0 1px, transparent 1px 5px)`,
        }}
      />
      <span>
        Incomplete data
        <span className="sr-only">: {[...new Set(labels)].join(", ")}</span>
      </span>
    </p>
  );
}

/** The axis labels of the flagged buckets. */
export const incompleteLabels = (data: OverviewTransaction[], timeRange?: string, utcDays?: boolean): string[] =>
  data.filter(isIncomplete).map((bucket) => TimeFormatter.formatTick(bucket.datetime, timeRange, undefined, utcDays));
