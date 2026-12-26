import { sampleTransactions } from "@msqd/lydia/Models/Transactions/transactions.samples";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { RequestSummary } from "./RequestSummary";

const meta = {
  title: "Elements/Transactions/RequestSummary",
  component: RequestSummary,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component: [
          "A transaction's request on one line: method, API name, path and query. Internal: the list and the",
          "detail render it, it is not part of the public API.",
        ].join("\n"),
      },
    },
  },
  args: {
    transaction: { ...sampleTransactions[0], httpRequestMethod: "GET", apiName: undefined, url: "/api/users" },
  },
} satisfies Meta<typeof RequestSummary>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("/api/users")).toBeInTheDocument();
  },
};

export const WithApiName: Story = {
  args: {
    transaction: { ...sampleTransactions[0], httpRequestMethod: "POST", apiName: "billing-api", url: "/v1/invoices" },
  },
};

export const WithQuery: Story = {
  args: {
    transaction: {
      ...sampleTransactions[0],
      httpRequestMethod: "GET",
      apiName: "orders-api",
      url: "/orders?status=open&page=2",
    },
  },
};

export const LongPath: Story = {
  args: {
    transaction: {
      ...sampleTransactions[0],
      apiName: "orders-api",
      url: "/v1/organizations/0b6d3f7e-9a1c-4e55-8c2f-1d7f3f0a9b42/projects/a-very-long-project-name/orders/2026/12/16/items?include=lines,customer,shipping&expand=all",
    },
  },
};
