import type { DataTableLayout } from "@msqd/lydia/Components/DataTable/DataTable";

const columns = ["request", "response", "duration", "date"] as const;

/** The width, in pixels of the list itself, from which a column shows. */
export type TransactionsListColumnWidth = 640 | 768 | 1024;

/** The width from which each column of `TransactionsList` shows. A column left out shows at every width. */
export type TransactionsListColumnsFrom = Partial<Record<(typeof columns)[number], TransactionsListColumnWidth>>;

// Class names are spelled out because Tailwind scans source text and cannot see a composed string.
// Each variant reads the width of the `@container/transactions` around the table.
const hiddenUnder: Record<TransactionsListColumnWidth, string> = {
  640: "@max-[640px]/transactions:hidden",
  768: "@max-[768px]/transactions:hidden",
  1024: "@max-[1024px]/transactions:hidden",
};

/** A cell of a stacked row. `shadow-none` leaves the selected row's bar to the row, which is no longer a table row. */
const cell = "@max-[1024px]/transactions:block @max-[1024px]/transactions:p-0 @max-[1024px]/transactions:shadow-none";

const stacked: Record<string, string> = {
  // Out of the flow, beside the three lines. The bar of a selected row is drawn by this first cell too.
  flags:
    "@max-[1024px]/transactions:block @max-[1024px]/transactions:absolute @max-[1024px]/transactions:inset-y-0 @max-[1024px]/transactions:left-0 @max-[1024px]/transactions:w-auto @max-[1024px]/transactions:px-2 @max-[1024px]/transactions:pt-2.5",
  request: `${cell} @max-[1024px]/transactions:basis-full @max-[1024px]/transactions:min-w-0 @max-[1024px]/transactions:max-w-none @max-[1024px]/transactions:whitespace-normal`,
  response: cell,
  duration: cell,
  date: cell,
};

/**
 * Widths of the placeholder bars of a stacked row, whose cells have no content to size them. The last three fit one
 * line at 320 px, so a placeholder row stays `h-10` and the table as tall as its empty state.
 */
const placeholders: Record<string, string> = {
  flags: "@max-[1024px]/transactions:pt-3.5 @max-[1024px]/transactions:[&>div]:w-5",
  response: "@max-[1024px]/transactions:w-20",
  duration: "@max-[1024px]/transactions:w-12",
  date: "@max-[1024px]/transactions:w-24",
};

/**
 * How the list's table takes `columnsFrom`: stacked rows under 1024 px, and no column under its own width.
 *
 * `undefined`, and the list unchanged, unless the prop is an object. Only the four columns are read, as own
 * properties, and only the three widths count: anything else leaves a column shown at every width.
 */
export function columnsLayout(columnsFrom: unknown, hasFavorites: boolean): DataTableLayout | undefined {
  if (typeof columnsFrom !== "object" || columnsFrom === null || Array.isArray(columnsFrom)) return undefined;

  const classes = { ...stacked };
  for (const name of columns) {
    const width: unknown = Object.hasOwn(columnsFrom, name) ? (columnsFrom as Record<string, unknown>)[name] : null;
    if (width === 640 || width === 768 || width === 1024) classes[name] += ` ${hiddenUnder[width]}`;
  }

  const row = `@max-[1024px]/transactions:relative @max-[1024px]/transactions:flex @max-[1024px]/transactions:flex-wrap @max-[1024px]/transactions:items-center @max-[1024px]/transactions:gap-x-4 @max-[1024px]/transactions:pr-2 ${
    hasFavorites ? "@max-[1024px]/transactions:pl-11" : "@max-[1024px]/transactions:pl-2"
  }`;

  return {
    container: "@container/transactions",
    table: "@max-[1024px]/transactions:block",
    head: "@max-[1024px]/transactions:sr-only",
    body: "@max-[1024px]/transactions:block",
    row: `${row} @max-[1024px]/transactions:gap-y-1 @max-[1024px]/transactions:py-2`,
    placeholderRow: `${row} @max-[1024px]/transactions:content-center @max-[1024px]/transactions:gap-y-2`,
    emptyRow: "@max-[1024px]/transactions:block",
    emptyCell:
      "@max-[1024px]/transactions:flex @max-[1024px]/transactions:flex-col @max-[1024px]/transactions:items-center @max-[1024px]/transactions:justify-center",
    columns: classes,
    placeholders,
  };
}
