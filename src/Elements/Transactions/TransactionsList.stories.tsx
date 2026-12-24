import { sampleTransactions } from "@msqd/lydia/Models/Transactions/transactions.samples";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, within } from "storybook/test";
import { TransactionsList } from "./TransactionsList";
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
      { ...abandoned, id: "abandoned", method: "POST", url: "/v1/chat/completions" },
      { ...abandoned, id: "abandoned-without-code", url: "/api/reports/2026-12", statusCode: undefined },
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
