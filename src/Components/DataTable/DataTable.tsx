import { InboxIcon } from "@heroicons/react/24/outline";
import type { ComponentProps, KeyboardEvent, ReactNode, SyntheticEvent } from "react";
import { isValidElement, useEffect, useRef, useState } from "react";
import { twMerge } from "tailwind-merge";

export interface Column<TRow = unknown, TValue = unknown> {
  label: string;
  /** Method syntax on purpose: its parameter is then checked bivariantly, so `Column<TRow, number>` fits `Column<TRow, unknown>`. */
  format?(value: TValue): ReactNode;
  get?: (row: TRow) => TValue;
  onClick?: (row: TRow) => unknown;
  className?: string;
  headerClassName?: string;
  /**
   * Keep the label as the header's name but draw no text, for a column whose
   * cells explain themselves (a star, a checkbox). An empty header names
   * nothing for a screen reader.
   */
  labelHidden?: boolean;
  /**
   * Draw this column's cell as the row's header, `<th scope="row">`, so a
   * screen reader announces it with every other cell of the row. Give it to
   * the one column that names a row, the way a reader would: a path, a name.
   */
  rowHeader?: boolean;
}

// Helper type for columns that automatically infer correct TValue based on get function
export interface TypedColumn<TRow, TValue> extends Column<TRow, TValue> {
  get: (row: TRow) => TValue;
  format?(value: TValue): ReactNode;
}

// Helper type for simple columns that use row properties directly
export interface SimpleColumn<TRow, K extends keyof TRow> extends Column<TRow, TRow[K]> {
  get?: never;
  format?(value: TRow[K]): ReactNode;
}

/**
 * Columns for one row type, with `format` seeing exactly what `get` returned.
 *
 * `types` is keyed by string and typed `Column<TRow, unknown>`, because a table's
 * columns hold different kinds of value and one map has to carry them all.
 * Written directly, that `any` reaches `format`: a column reading a number and
 * formatting it as a string type-checks, and the mistake arrives as
 * `undefined is not a function` in a browser. `TypedColumn` says the right
 * thing and nothing was in a position to apply it, since inference cannot run
 * through the map's own annotation.
 *
 * Call this once per row type and build each column through what it returns:
 *
 * ```tsx
 * const column = columnsFor<Transaction>();
 *
 * const types: Record<string, Column<Transaction, unknown>> = {
 *   status: column({
 *     label: "Status",
 *     get: (row) => row.httpResponseStatusCode,  // row is Transaction
 *     format: (status) => <StatusBadge code={status} />,  // status is number
 *   }),
 * };
 * ```
 *
 * The row type is fixed once so it is not repeated on every `get`, and the
 * value type is inferred per column. It is the shape TanStack Table settled on
 * with `createColumnHelper<Row>()`, and for the same reason: TypeScript can
 * infer a value type from a function it is given, and cannot infer one from
 * the type of the map that function's result lands in.
 *
 * **Nothing that already passes a `types` map has to change.** The prop's type
 * is untouched, and what this returns is an ordinary `Column`.
 *
 * This is for a column that computes its value. One that reads a row property
 * straight has no `get` for a value type to be inferred from, and is already
 * served by `SimpleColumn<TRow, K>`.
 */
export function columnsFor<TRow>() {
  return <TValue,>(column: TypedColumn<TRow, TValue>): TypedColumn<TRow, TValue> => column;
}

export type BaseRow = Record<string, unknown>;

/**
 * `children` is the one table attribute a caller cannot pass: the rows and the
 * header are built from `rows`, `types` and `columns`, so anything handed in
 * here could only be dropped or fight them. `role` is accepted by the type and
 * then overruled — see the comment on the element itself.
 */
export interface DataTableProps<TRow extends object, TComputed extends object = BaseRow>
  extends Omit<ComponentProps<"table">, "children"> {
  rows: TRow[];
  types: Record<string, Column<TRow, unknown>>;
  columns?: Array<keyof (TRow & TComputed)>;
  /**
   * Keys and clicks aimed at a control inside the row act on the control, not the row. Those from outside the row's
   * DOM, a widget portalled out of a cell (a `Select` list, a `Dialog`), never call it.
   */
  onRowClick?: (row: TRow) => unknown;
  selected?: TRow;
  rowKey?: keyof TRow;
  /**
   * Shown in place of the rows when there are none and the table is not loading.
   * Any falsy value except `0` (`undefined`, `null`, `false`, `""`) falls back to "No data".
   */
  emptyState?: ReactNode;
  /**
   * What the status region says about an empty table. It is announced when a load ends empty, and
   * again when its text changes while the table stays empty after that load; never on first render,
   * and not when rows disappear without a load (a loaded list filtered down to nothing).
   * Defaults to `emptyState` when that is a non-blank string, else "No data"; an empty or blank
   * string falls back like `undefined`, so a missing translation never silences the region. Give it
   * when `emptyState` is a node: its text is not read back from the DOM, which would run its parts
   * together and read buttons as text.
   */
  emptyAnnouncement?: string;
  /**
   * Replaces the rows with placeholders and marks the table busy, so an empty result is not mistaken for a slow one.
   *
   * A visually hidden `role="status"` region after the table says "Loading", then
   * `emptyAnnouncement` when a load ends with no rows (see there). It says nothing on first render or with rows.
   *
   * Height: the placeholders are as many as the rows they replace, at most `MAX_SKELETON_ROWS`,
   * or `SKELETON_ROWS` when there are none; the empty state is always as tall as `SKELETON_ROWS`
   * placeholders. Loading that starts from no rows and ends empty therefore never jumps, while a
   * table of more than `SKELETON_ROWS` rows that ends empty does: the empty state keeps the
   * `SKELETON_ROWS` height rather than the old one, a trade-off left to the maintainer's acceptance.
   */
  isLoading?: boolean;
}

/**
 * Classes a list of this library adds to restyle its own table, to stack its rows say. Not part of the package's
 * API: it is used through `LayoutDataTable`, which the `DataTable` entry point does not export.
 *
 * Given a layout, every part of the table states the role it has: a `display` other than the table's own takes the
 * implicit one away in some browsers.
 */
export interface DataTableLayout {
  /** For the element around the table, whose width the other classes may query. The caller sets it. */
  container: string;
  table: string;
  head: string;
  body: string;
  row: string;
  placeholderRow: string;
  emptyRow: string;
  emptyCell: string;
  /** By column name: its header cell, its cells and its placeholders. */
  columns: Record<string, string>;
  /** By column name: its placeholders only. */
  placeholders: Record<string, string>;
}

const CONTROL_SELECTOR = [
  "a[href]",
  "button",
  "input",
  "select",
  "textarea",
  "label",
  '[contenteditable]:not([contenteditable="false" i])',
  '[role="button"]',
  '[role="link"]',
  '[role="checkbox"]',
  '[role="switch"]',
  '[role="menuitem"]',
].join(",");

/**
 * Whether the event's target was in the row's DOM. React also bubbles events out of portals (a `Select` list, a
 * `Dialog`). The path is the one of the dispatch: a target removed since, as a list closing on its click, keeps it.
 */
const isFromRow = (event: SyntheticEvent<HTMLTableRowElement>) =>
  event.nativeEvent.composedPath().includes(event.currentTarget);

/** Whether an event was aimed at a control inside the row, which then owns it. A label counts only when it labels one. */
const isAimedAtControl = (event: SyntheticEvent<HTMLTableRowElement>) => {
  let control = event.target instanceof Element ? event.target.closest(CONTROL_SELECTOR) : null;
  while (control instanceof HTMLLabelElement && control.control === null) {
    control = control.parentElement?.closest(CONTROL_SELECTOR) ?? null;
  }
  return control !== null && event.currentTarget.contains(control);
};

const tableClasses = "min-w-full divide-y divide-gray-300 text-left";
const thClasses = "whitespace-nowrap px-2 py-3.5 text-left text-sm font-semibold text-gray-900";
const tdClasses = "whitespace-nowrap px-2 py-2 text-sm font-medium text-gray-900";

/**
 * Placeholder rows drawn while loading with no rows to stand in for. The empty
 * state takes the height of exactly these (`SKELETON_ROWS` rows of
 * `h-10`, written `h-50` below), so loading then empty does not jump.
 */
const SKELETON_ROWS = 5;
/** A 10 000-row table switching to loading must not draw 10 000 pulsing rows. */
const MAX_SKELETON_ROWS = 10;
const skeletonRowClasses = "h-10";
// The selected row's 4 px primary bar: the row is `bg-slate-50` like a hovered one, the bar alone says "selected".
// Drawn on the row and on its first cell, neither is a duplicate. The cell's: WebKit paints no shadow on a table row,
// and a cell's background covers the row's. The row's: the consumer's column classes can hide the cell or its shadow.
const selectedBarClasses = "shadow-[inset_4px_0_0_var(--color-primary-600)]";
const emptyCellClasses = "h-50 px-2 text-center text-sm font-normal text-gray-500";

/** `classes`, then what a layout adds to them, if anything. */
const withLayout = (classes: string, added: string | undefined) => (added ? `${classes} ${added}` : classes);

/** `columns` are the known column names, none when the table has no `columns` yet: one placeholder is drawn then. */
function LoadingRows({ columns, count, layout }: { columns: string[]; count: number; layout?: DataTableLayout }) {
  return Array.from({ length: count }, (_, index) => (
    <tr
      // biome-ignore lint/suspicious/noArrayIndexKey: skeleton rows are identical placeholders with no identity
      key={index}
      role={layout && "row"}
      className={withLayout(skeletonRowClasses, layout?.placeholderRow)}
    >
      {(columns.length > 0 ? columns : [""]).map((name) => (
        <td
          key={name}
          role={layout && "gridcell"}
          className={withLayout(withLayout("px-2", layout?.columns[name]), layout?.placeholders[name])}
        >
          <div aria-hidden="true" className="h-3 rounded bg-gray-200 motion-safe:animate-pulse" />
        </td>
      ))}
    </tr>
  ));
}

function EmptyRow({
  columnCount,
  children,
  layout,
}: {
  columnCount: number;
  children: ReactNode;
  layout?: DataTableLayout;
}) {
  return (
    <tr role={layout && "row"} className={layout?.emptyRow}>
      <td role={layout && "gridcell"} colSpan={columnCount} className={withLayout(emptyCellClasses, layout?.emptyCell)}>
        {children || children === 0 ? (
          children
        ) : (
          <div className="flex flex-col items-center gap-2">
            <InboxIcon aria-hidden="true" className="h-8 w-8 text-gray-400" />
            No data
          </div>
        )}
      </td>
    </tr>
  );
}

function formatRowValue<TRow extends object, TComputed extends object>(
  type: Column<TRow, unknown>,
  row: TRow,
  name: keyof (TRow & TComputed),
): ReactNode {
  try {
    let value: unknown;
    if (type.get) {
      value = type.get(row);
    } else {
      // Use string key to access row property
      value = (row as Record<string, unknown>)[String(name)];
    }

    if (type.format) {
      return type.format(value);
    }

    if (value === undefined || value === null || value === "") {
      return "-";
    }

    if (typeof value === "boolean") {
      return String(value);
    }

    if (typeof value === "object" && !isValidElement(value)) {
      return JSON.stringify(value);
    }

    return value as ReactNode;
  } catch (e) {
    console.error(`Error while rendering value of ${String(name)}:\n`, e);
    /* todo warning sign with error in hover ? */
    return "n/a";
  }
}

export function DataTable<TRow extends object, TComputed extends object = BaseRow>(
  props: DataTableProps<TRow, TComputed>,
) {
  return <LayoutDataTable<TRow, TComputed> {...props} />;
}

/** `DataTable` with the classes of a layout: see `DataTableLayout`. */
export function LayoutDataTable<TRow extends object, TComputed extends object = BaseRow>({
  layout,
  columns,
  onRowClick,
  rows,
  types,
  selected = undefined,
  rowKey = "id" as keyof TRow, // rows without an `id` must pass `rowKey`
  emptyState,
  emptyAnnouncement,
  isLoading = false,
  className,
  ...table
}: DataTableProps<TRow, TComputed> & { layout?: DataTableLayout }) {
  const body = useRef<HTMLTableSectionElement>(null);

  const isKnown = (name: keyof (TRow & TComputed)) => types[String(name)] !== undefined;
  const knownColumns = columns?.filter(isKnown);
  // A string key, so the effect logs on a change of the missing set and not on every new `columns` array.
  const missingKey = JSON.stringify(columns?.filter((name) => !isKnown(name)).map(String) ?? []);
  useEffect(() => {
    for (const name of JSON.parse(missingKey) as string[]) {
      console.error(`DataTable: column "${name}" has no entry in \`types\`, it is skipped.`);
    }
  }, [missingKey]);

  const columnCount = Math.max(1, knownColumns?.length ?? 0);

  const isEmpty = !isLoading && rows.length === 0;
  // `||`, not a default value: an empty or blank string (a missing translation) must not silence the region.
  // Only a string is trimmed; any other value (a JavaScript consumer's number or node) passes through untouched.
  const customAnnouncement = typeof emptyAnnouncement === "string" ? emptyAnnouncement.trim() : emptyAnnouncement;
  const announcement =
    customAnnouncement || (typeof emptyState === "string" && emptyState.trim() ? emptyState : "No data");

  // Derived while rendering: an announcement is a transition (a load ending), not a state of the props.
  const [wasLoading, setWasLoading] = useState(isLoading);
  const [loadEnded, setLoadEnded] = useState(false);
  if (wasLoading !== isLoading) {
    setWasLoading(isLoading);
    setLoadEnded(wasLoading);
  } else if (loadEnded && rows.length > 0) {
    setLoadEnded(false);
  }

  const isSelected = (row: TRow) =>
    selected !== undefined &&
    row[rowKey] !== undefined &&
    selected[rowKey] !== undefined &&
    selected[rowKey] === row[rowKey];

  /**
   * One tab stop for the whole table, on the chosen row when there is one.
   *
   * A row per tab stop would put a hundred of them between the table and
   * whatever follows it, and returning to the table would start again from the
   * top rather than from the row being read.
   */
  const selectedIndex = rows.findIndex(isSelected);
  const tabStop = selectedIndex === -1 ? 0 : selectedIndex;

  /** Deliberately clamped rather than wrapped: an end a reader cannot see is
   * still an end, and silently reappearing at the other one hides it. */
  const focusRow = (index: number) => {
    const elements = body.current?.rows;
    if (!elements?.length) return;
    elements[Math.max(0, Math.min(index, elements.length - 1))]?.focus();
  };

  const onRowKeyDown = (event: KeyboardEvent<HTMLTableRowElement>, row: TRow, index: number) => {
    if (!onRowClick || !isFromRow(event) || isAimedAtControl(event)) return;

    switch (event.key) {
      case "Enter":
      case " ":
        // Space scrolls the page unless it is claimed here.
        event.preventDefault();
        onRowClick(row);
        break;
      case "ArrowDown":
        event.preventDefault();
        focusRow(index + 1);
        break;
      case "ArrowUp":
        event.preventDefault();
        focusRow(index - 1);
        break;
      case "Home":
        event.preventDefault();
        focusRow(0);
        break;
      case "End":
        event.preventDefault();
        focusRow(rows.length - 1);
        break;
    }
  };

  return (
    <>
      {/*
      The caller's attributes first, then the two this component owns.

      `className` is merged rather than replaced, so a caller adding a margin
      does not silently drop the table's own layout.

      `role` is last, which makes it the component's rather than the caller's.
      A grid only once its rows can be chosen: `aria-selected` on a row means
      nothing on a plain table, and announcing an interactive grid for a table
      nobody can operate is a promise it does not keep. Both halves come from
      the same answer, so a caller setting `role="table"` on a selectable table
      would leave `aria-selected` on rows that are not in a grid. That is the
      lie this component stopped telling, and it is not worth reintroducing
      through a prop.
    */}
      <table
        {...table}
        className={withLayout(twMerge(tableClasses, className), layout?.table)}
        role={onRowClick ? "grid" : layout && "table"}
        aria-busy={isLoading || table["aria-busy"]}
      >
        <thead role={layout && "rowgroup"} className={layout?.head}>
          <tr role={layout && "row"}>
            {knownColumns?.map((name) => {
              const colName = String(name);
              const colType = types[colName];
              if (colType === undefined) return null;
              return (
                <th
                  role={layout && "columnheader"}
                  scope="col"
                  key={colName}
                  className={withLayout(`${thClasses} ${colType.headerClassName ?? ""}`, layout?.columns[colName])}
                >
                  {colType.labelHidden ? (
                    <span className="sr-only">{colType.label ?? name}</span>
                  ) : (
                    (colType.label ?? name)
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody
          ref={body}
          role={layout && "rowgroup"}
          className={withLayout("divide-y divide-gray-200 bg-white", layout?.body)}
        >
          {isLoading && (
            <LoadingRows
              columns={knownColumns?.map(String) ?? []}
              layout={layout}
              count={rows.length > 0 ? Math.min(rows.length, MAX_SKELETON_ROWS) : SKELETON_ROWS}
            />
          )}
          {isEmpty && (
            <EmptyRow columnCount={columnCount} layout={layout}>
              {emptyState}
            </EmptyRow>
          )}
          {(isLoading ? [] : rows).map((row, index) => {
            return (
              <tr
                role={layout && "row"}
                key={row[rowKey] === undefined ? index : String(row[rowKey])}
                onClick={
                  onRowClick
                    ? (e) => {
                        if (!isFromRow(e) || isAimedAtControl(e)) return;
                        e.preventDefault();
                        e.stopPropagation();
                        onRowClick(row);
                      }
                    : undefined
                }
                tabIndex={onRowClick ? (index === tabStop ? 0 : -1) : undefined}
                aria-selected={onRowClick ? isSelected(row) : undefined}
                onKeyDown={onRowClick ? (event) => onRowKeyDown(event, row, index) : undefined}
                className={[
                  "hover:bg-slate-50",
                  // A pointer over a row nothing happens on was a lie the table
                  // told before it could be operated at all. And a tab stop with
                  // no visible focus is one nobody can follow -- WCAG 2.4.7.
                  onRowClick
                    ? "cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-600"
                    : "",
                  isSelected(row) ? `bg-slate-50 ${selectedBarClasses}` : "",
                  layout?.row ?? "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                {knownColumns?.map((name, index) => {
                  const colName = String(name);
                  const colType = types[colName];
                  if (colType === undefined) return null;
                  const colProps: { onClick?: () => unknown } = {};
                  if (colType.onClick !== undefined) {
                    const onClick = colType.onClick;
                    colProps.onClick = () => onClick(row);
                  }
                  const Cell = colType.rowHeader ? "th" : "td";
                  return (
                    <Cell
                      role={layout && (colType.rowHeader ? "rowheader" : "gridcell")}
                      key={colName}
                      scope={colType.rowHeader ? "row" : undefined}
                      className={withLayout(
                        `${tdClasses} ${colType.className ?? ""}${index === 0 && isSelected(row) ? ` ${selectedBarClasses}` : ""}`,
                        layout?.columns[colName],
                      )}
                      {...colProps}
                    >
                      {formatRowValue<TRow, TComputed>(colType, row, name)}
                    </Cell>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
      {/* Outside the table, so the region persists and is not part of the `aria-busy` subtree. */}
      <div role="status" className="sr-only">
        {isLoading ? "Loading" : loadEnded && isEmpty ? announcement : ""}
      </div>
    </>
  );
}
