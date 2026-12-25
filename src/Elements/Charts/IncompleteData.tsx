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

/** Line and paragraph separators break a line in WebKit, `nowrap` or not: like any control character, a space. */
const lineSafe = (kind: string): string => kind.replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, " ");

/** One line whatever the kind and the font: a name that does not fit ends with an ellipsis, and the count stays whole. */
function formatDropLine([kind, count]: [string, number]): string {
  return (
    '<br/><span class="inline-flex max-w-full"><span class="whitespace-pre">Dropped </span>' +
    `<span class="truncate">${escapeTooltipHtml(lineSafe(cutKind(kind)))}</span>` +
    `<span class="whitespace-pre">: ${escapeTooltipHtml(formatDropCount(count))}</span></span>`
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

  // The text wraps instead of widening the tooltip past the chart. `w-max` keeps the width the same wherever
  // ECharts places the tooltip. Classes only: ECharts sets this with `innerHTML`, and `style-src 'self'` blocks
  // the `style` attributes in it.
  return (
    `${body}<hr class="my-[4px] border-t border-gray-200"/>` +
    '<div class="w-max max-w-[15rem] whitespace-normal wrap-anywhere">' +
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
