import { sampleTransactions } from "@msqd/lydia/Models/Transactions/transactions.samples";
import type { Transaction } from "@msqd/lydia/Models/Transactions/types";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";
import { TransactionsList, type TransactionsListProps } from "./TransactionsList";
import { TransactionsListFilters } from "./TransactionsListFilters";
import { TransactionsListHeader } from "./TransactionsListHeader";
import { useClientSideTransactions } from "./useClientSideTransactions";

const meta = {
  title: "Elements/Transactions/TransactionsList",
  component: TransactionsList,
  tags: ["autodocs"],
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component: [
          "The transactions table with its pagination, selection, favourites and empty state. It does not",
          "filter, search or paginate: it renders the rows it is given and reports intent upward.",
          "",
          "A page puts its heading, search field and filters sidebar around it through `searchSlot` and",
          "`filtersSlot`; with neither it is the embedded form, for a drawer or a panel.",
        ].join("\n"),
      },
    },
  },
  args: { transactions: sampleTransactions },
} satisfies Meta<typeof TransactionsList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Embedded: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("heading", { name: "Transactions" })).not.toBeInTheDocument();
    await expect(canvas.queryByRole("button", { name: "Show filters sidebar" })).not.toBeInTheDocument();
  },
};

const [finished] = sampleTransactions;
const abandoned = {
  ...finished,
  status: "Abandoned",
  responseTime: undefined,
  tpdex: undefined,
  cached: undefined,
  cacheStatus: undefined,
} as const;

/** Transactions that never finished recording, one with a status code and one without. */
export const Abandoned: Story = {
  args: {
    transactions: [
      finished,
      { ...abandoned, id: "abandoned", httpRequestMethod: "POST", url: "/v1/chat/completions" },
      { ...abandoned, id: "abandoned-without-code", url: "/api/reports/2026-12", httpResponseStatusCode: undefined },
    ],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByText("Abandoned")).toHaveLength(2);
    await expect(canvas.getByRole("img", { name: "No status code" })).toBeVisible();
  },
};

export const Empty: Story = {
  args: { transactions: [] },
};

export const EmptyBecauseNarrowed: Story = {
  args: { transactions: [], search: "payments", onResetFilters: () => undefined },
};

export const Loading: Story = {
  args: { transactions: [], isLoading: true },
};

const WithSlotsExample = () => {
  const { facets, onFiltersChange, onSearchChange, ...list } = useClientSideTransactions(sampleTransactions);
  const [open, setOpen] = useState(true);
  return (
    <TransactionsList
      {...list}
      searchSlot={<TransactionsListHeader search={list.search} onSearchChange={onSearchChange} />}
      filtersSlot={
        <TransactionsListFilters
          open={open}
          onOpenChange={setOpen}
          filters={list.filters}
          onFiltersChange={onFiltersChange}
          onResetFilters={list.onResetFilters}
          facets={facets}
        />
      }
    />
  );
};

export const WithSearchAndFilters: Story = {
  render: () => <WithSlotsExample />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("heading", { name: "Transactions" })).toBeInTheDocument();
    await expect(canvas.getByRole("button", { name: "Hide filters sidebar" })).toBeInTheDocument();
  },
};

const [base] = sampleTransactions;
const row = (id: string, fields: Partial<Transaction>): Transaction => ({
  ...base,
  tpdex: undefined,
  cached: undefined,
  cacheStatus: undefined,
  ...fields,
  id,
});

const longPath =
  "/v2/organizations/8f14e45f-ceea-467f-a830-3c1f5ad2e6b1/invoices/2026-000482/line-items?expand=taxes,discounts&limit=100";

const stackedRows: Transaction[] = [
  row("profile", {
    httpRequestMethod: "GET",
    apiName: "users-api",
    url: "/api/users/123/profile",
    httpResponseStatusCode: 200,
    responseTime: 15,
    cacheStatus: "hit",
    timestamp: "2026-12-23T10:30:00Z",
  }),
  row("invoices", {
    httpRequestMethod: "POST",
    apiName: "billing-api",
    url: longPath,
    httpResponseStatusCode: 500,
    responseTime: 1800,
    timestamp: "2026-12-23T10:28:41Z",
  }),
  row("session", {
    httpRequestMethod: "DELETE",
    apiName: "users-api",
    url: "/api/sessions/current",
    httpResponseStatusCode: 204,
    responseTime: 0,
    timestamp: "2026-12-23T10:27:03Z",
  }),
  row("missing-user", {
    httpRequestMethod: "GET",
    apiName: "users-api",
    url: "/api/users/999",
    httpResponseStatusCode: 404,
    responseTime: 42,
    timestamp: "2026-12-23T10:25:19Z",
  }),
];

const favorites = new Set(["invoices"]);
const frame = (width: number): NonNullable<Story["decorators"]> => [
  (Story) => (
    <div style={{ width }}>
      <Story />
    </div>
  ),
];

const columnNames = ["Favourite", "Request", "Response", "Duration", "Date"];

/** The roles of a grid, and the columns that show: a hidden one is gone from them, header and cells alike. */
const expectGrid = async (list: HTMLElement, shown: string[]) => {
  const grid = within(list).getByRole("grid");
  await expect(within(grid).getAllByRole("rowgroup")).toHaveLength(2);
  const headers = within(grid).getAllByRole("columnheader");
  await expect(headers.map((header) => header.textContent)).toEqual(shown);
  const [, ...rows] = within(grid).getAllByRole("row");
  for (const item of rows) await expect(within(item).getAllByRole("gridcell")).toHaveLength(shown.length);
};

const isStacked = async (list: HTMLElement, stacked: boolean) => {
  const [head] = within(list).getAllByRole("rowgroup");
  const { width, height } = (head as HTMLElement).getBoundingClientRect();
  // Stacked, the column titles are not seen, and stay for assistive technology.
  await expect(width <= 1 && height <= 1).toBe(stacked);
};

const expectNoHorizontalScroll = async (list: HTMLElement) => {
  const scroller = within(list).getByRole("grid").parentElement as HTMLElement;
  await expect(scroller.scrollWidth).toBeLessThanOrEqual(scroller.clientWidth);
};

const phoneArgs = {
  transactions: stackedRows,
  columnsFrom: { date: 640 },
  favorites,
  onFavoriteChange: fn(),
  onTransactionSelect: fn(),
} satisfies Partial<Story["args"]>;

/** A phone: stacked rows, the date left out under 640 px. */
export const ColumnsOnAPhone: Story = {
  args: phoneArgs,
  decorators: frame(390),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expectGrid(canvasElement, columnNames.slice(0, 4));
    await isStacked(canvasElement, true);
    await expectNoHorizontalScroll(canvasElement);
    await expect(canvas.getByText("500 Internal Server Error")).toBeVisible();

    const path = canvas.getByText("/api/users/123/profile");
    const [method] = canvas.getAllByTestId("method-badge-GET");
    const status = canvas.getByTestId("status-badge-200");
    await expect(path.getBoundingClientRect().top).toBeGreaterThanOrEqual(method!.getBoundingClientRect().bottom);
    await expect(status.getBoundingClientRect().top).toBeGreaterThanOrEqual(path.getBoundingClientRect().bottom);
    // The duration shares the status's line.
    const duration = canvas.getByText("15 ms").getBoundingClientRect();
    await expect(duration.top).toBeLessThan(status.getBoundingClientRect().bottom);
    await expect(duration.left).toBeGreaterThan(status.getBoundingClientRect().right);

    // Two lines at most for the path, and the rest is cut.
    const long = canvas.getByText(/^\/v2\/organizations/).parentElement as HTMLElement;
    await expect(long.clientHeight).toBeLessThanOrEqual(2 * Number.parseFloat(getComputedStyle(long).lineHeight));
    await expect(long.scrollHeight).toBeGreaterThan(long.clientHeight);

    const favourite = canvas.getByRole("button", { name: "Favourite GET /api/users/123/profile" });
    await expect(favourite.getBoundingClientRect().right).toBeLessThanOrEqual(method!.getBoundingClientRect().left);
    await userEvent.click(favourite);
    await expect(args.onFavoriteChange).toHaveBeenLastCalledWith("profile", true);
    await expect(args.onTransactionSelect).not.toHaveBeenCalled();
    favourite.focus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onTransactionSelect).not.toHaveBeenCalled();

    const [, first, second] = canvas.getAllByRole("row");
    await userEvent.click(first!);
    await expect(first).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowDown}");
    await expect(second).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(second).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{Home}");
    await expect(first).toHaveFocus();
    await userEvent.keyboard("{End}{ArrowUp} ");
    await expect(args.onTransactionSelect).toHaveBeenLastCalledWith(stackedRows[2]);
  },
};

/** From 640 px the date joins the third line. */
export const ColumnsAt640: Story = {
  args: phoneArgs,
  decorators: frame(640),
  play: async ({ canvasElement }) => {
    await expectGrid(canvasElement, columnNames);
    await isStacked(canvasElement, true);
    await expectNoHorizontalScroll(canvasElement);
  },
};

/** From 1024 px the list is the table it is without the prop. */
export const ColumnsAt1280: Story = {
  args: phoneArgs,
  decorators: frame(1280),
  play: async ({ canvasElement }) => {
    await expectGrid(canvasElement, columnNames);
    await isStacked(canvasElement, false);
  },
};

const BesideSidebarExample = (props: { columnsFrom: TransactionsListProps["columnsFrom"] }) => (
  <TransactionsList
    {...phoneArgs}
    {...props}
    filtersSlot={<TransactionsListFilters open onOpenChange={() => undefined} onFiltersChange={() => undefined} />}
  />
);

/** The width that counts is the list's own: beside the filters sidebar, a 1280 px list has less than 1024 px left. */
export const ColumnsBesideSidebar: Story = {
  render: (args) => <BesideSidebarExample columnsFrom={args.columnsFrom} />,
  args: phoneArgs,
  decorators: frame(1280),
  play: async ({ canvasElement }) => {
    await expectGrid(canvasElement, columnNames);
    await isStacked(canvasElement, true);
  },
};

const widths = [1024, 1023, 768, 767, 640, 639];

/** Each width where a column or the form changes, and one pixel under it, as lists of one page. */
export const ColumnsAtTheirWidths: Story = {
  render: (args) => (
    <div className="space-y-6">
      {widths.map((width) => (
        <div key={width} style={{ width }}>
          <TransactionsList {...args} aria-label={`${width} px`} />
        </div>
      ))}
    </div>
  ),
  args: { transactions: stackedRows, columnsFrom: { response: 640, duration: 768, date: 1024 } },
  play: async ({ canvasElement }) => {
    const shownAt: Record<number, string[]> = {
      1024: ["Request", "Response", "Duration", "Date"],
      1023: ["Request", "Response", "Duration"],
      768: ["Request", "Response", "Duration"],
      767: ["Request", "Response"],
      640: ["Request", "Response"],
      639: ["Request"],
    };
    for (const width of widths) {
      const list = canvasElement.querySelector<HTMLElement>(`[aria-label="${width} px"]`) as HTMLElement;
      await expectGrid(list, shownAt[width] as string[]);
      await isStacked(list, width < 1024);
    }
  },
};

/** The hardest rows at 320 px: a path with nowhere to break, no status code, a request that was abandoned. */
export const ColumnsNarrowestRows: Story = {
  args: {
    ...phoneArgs,
    columnsFrom: {},
    transactions: [
      row("unbroken", {
        httpRequestMethod: "OPTIONS",
        apiName: "a".repeat(60),
        url: `/${"x".repeat(400)}`,
        httpResponseStatusCode: 511,
      }),
      row("no-code", { url: "/api/reports/2026-12", httpResponseStatusCode: undefined, responseTime: undefined }),
      row("abandoned", {
        httpRequestMethod: "POST",
        url: "/v1/chat/completions",
        status: "Abandoned",
        responseTime: undefined,
      }),
    ],
  },
  decorators: frame(320),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expectGrid(canvasElement, columnNames);
    await expectNoHorizontalScroll(canvasElement);
    const long = canvas.getByText(/^\/x+$/).parentElement as HTMLElement;
    // It wraps where it has to: two lines, none of them running past the cell.
    await expect(long.clientHeight).toBe(2 * Number.parseFloat(getComputedStyle(long).lineHeight));
    await expect(long.scrollWidth).toBeLessThanOrEqual(long.clientWidth);
    await expect(canvas.getByRole("img", { name: "No status code" })).toBeVisible();
    await expect(canvas.getByRole("img", { name: "No duration" })).toBeVisible();
    await expect(canvas.getByText("Abandoned")).toBeVisible();
    const { right } = canvas.getByRole("grid").getBoundingClientRect();
    for (const cell of canvas.getAllByRole("gridcell")) {
      await expect(cell.getBoundingClientRect().right).toBeLessThanOrEqual(right);
    }
  },
};

/** Placeholders take the columns and the form of the rows they stand for, and the height of the empty list. */
export const ColumnsLoading: Story = {
  args: { ...phoneArgs, transactions: [], isLoading: true },
  decorators: frame(320),
  play: async ({ canvasElement }) => {
    const [, ...rows] = within(canvasElement).getAllByRole("row");
    await expect(rows).toHaveLength(5);
    for (const item of rows) {
      await expect(within(item).getAllByRole("gridcell")).toHaveLength(4);
      await expect(item.getBoundingClientRect().height).toBeLessThanOrEqual(41);
    }
    await isStacked(canvasElement, true);
  },
};

const expectEmptyRow = async (canvasElement: HTMLElement, message: string) => {
  const canvas = within(canvasElement);
  const cell = canvas.getByRole("gridcell");
  await expect(cell).toHaveTextContent(message);
  await expect(cell.getBoundingClientRect().width).toBeGreaterThan(300);
  await expect(cell.getBoundingClientRect().height).toBe(200);
  await expectNoHorizontalScroll(canvasElement);
};

export const ColumnsEmpty: Story = {
  args: { ...phoneArgs, transactions: [] },
  decorators: frame(390),
  play: async ({ canvasElement }) => expectEmptyRow(canvasElement, "No transactions yet."),
};

export const ColumnsEmptyBecauseNarrowed: Story = {
  args: { ...phoneArgs, transactions: [], search: "payments", onResetFilters: fn() },
  decorators: frame(390),
  play: async ({ canvasElement, args }) => {
    await expectEmptyRow(canvasElement, "No transactions match these filters.");
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Reset filters" }));
    await expect(args.onResetFilters).toHaveBeenCalledOnce();
  },
};
