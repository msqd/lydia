import { escapeTooltipHtml } from "@msqd/lydia/Components/Charts/Utils/escapeTooltipHtml";
import { TimeFormatter } from "@msqd/lydia/Components/Charts/Utils/TimeFormatter";
import type { OverviewTransaction } from "@msqd/lydia/Models";
import { formatCount } from "@msqd/lydia/Models/Formatting";

/** The theme token of the hatch, for the chart and its legend. */
export const hatchToken = "--color-chart-incomplete";

/** `partial` comes from the consumer: only `true` flags a bucket. */
export const isIncomplete = (bucket: OverviewTransaction | undefined): boolean => bucket?.partial === true;

/** The drop lines that keep the tooltip inside the 300 px chart. */
const maxDroppedLines = 6;
/** More of a kind's name than one line can show: what is past it never reaches the page. */
const maxKindLength = 100;

const cutKind = (kind: string): string => {
  if (kind.length <= maxKindLength) return kind;
  // By code point, so that no surrogate pair is cut in half.
  const start = Array.from(kind.slice(0, 2 * maxKindLength + 1));
  return start.length <= maxKindLength ? kind : `${start.slice(0, maxKindLength).join("")}…`;
};

// Past the safe integers the digits mean nothing, and they would take many lines.
const formatDropCount = (count: number): string =>
  count > Number.MAX_SAFE_INTEGER
    ? new Intl.NumberFormat(undefined, { notation: "scientific" }).format(count)
    : formatCount(count);

/** A kind and a count this short fit one line in any glyphs they can hold: they stay plain text. */
const fitsOneLine = (kind: string, count: string): boolean => /^[a-z0-9_-]{1,12}$/.test(kind) && count.length <= 9;

/** One line whatever the kind: a name that may not fit shrinks to an ellipsis, and the count stays whole. */
function formatDropLine([kind, count]: [string, number]): string {
  const value = formatDropCount(count);
  if (fitsOneLine(kind, value)) return `<br/>Dropped ${escapeTooltipHtml(kind)}: ${escapeTooltipHtml(value)}`;

  return (
    '<br/><span style="display:inline-flex;max-width:100%"><span style="white-space:pre">Dropped </span>' +
    `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeTooltipHtml(cutKind(kind))}</span>` +
    `<span style="white-space:pre">: ${escapeTooltipHtml(value)}</span></span>`
  );
}

/**
 * The `Dropped <kind>: <count>` lines. `dropped` comes from the consumer: what is not a count by kind is left out.
 * When the kinds do not all fit, those with the largest counts stay, in the consumer's order, above `and N more`.
 */
function formatDropped(dropped: unknown): string {
  if (typeof dropped !== "object" || dropped === null || Array.isArray(dropped)) return "";

  const entries = Object.entries(dropped).filter(
    (entry): entry is [string, number] => entry[0].trim() !== "" && Number.isInteger(entry[1]) && entry[1] >= 0,
  );
  if (entries.length <= maxDroppedLines) return entries.map(formatDropLine).join("");

  // The sort is stable: of two equal counts, the earlier one stays.
  const largest = new Set([...entries].sort((a, b) => b[1] - a[1]).slice(0, maxDroppedLines - 1));
  const shown = entries.filter((entry) => largest.has(entry));

  return `${shown.map(formatDropLine).join("")}<br/>and ${formatCount(entries.length - shown.length)} more`;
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

  // The text wraps instead of widening the tooltip past the chart. `max-content` keeps the width the same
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
