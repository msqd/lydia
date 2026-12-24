import { ToastProvider } from "@msqd/lydia/Components/Toast";
import { sampleDetailedTransaction } from "@msqd/lydia/Elements/Transactions/TransactionsDetailPage.samples";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { TransactionDetail } from "./TransactionDetail";

const meta = {
  title: "Elements/Transactions/TransactionDetail",
  component: TransactionDetail,
  tags: ["autodocs"],
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "One transaction in full: its metadata, then its request and its response. It draws its sections only: the caller provides the layout, the title and the heading level.",
      },
    },
  },
  decorators: [
    (Story) => (
      <ToastProvider>
        <Story />
      </ToastProvider>
    ),
  ],
  args: { transaction: sampleDetailedTransaction },
} satisfies Meta<typeof TransactionDetail>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Request")).toBeInTheDocument();
    await expect(canvas.getByText("Response")).toBeInTheDocument();
  },
};

/** A response kept by the consumer: its header and its card give one size, that of `source`. */
export const SourceBody: Story = {
  args: {
    transaction: {
      ...sampleDetailedTransaction,
      response: {
        headers: [
          { name: "Content-Type", value: "application/pdf" },
          { name: "Content-Length", value: "100" },
        ],
        source: { url: "https://files.example.com/report.pdf", size: 5000 },
        size: 100,
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("4.9 kB")).toBeInTheDocument();
    await expect(canvas.getByText("application/pdf · 4.9 kB")).toBeInTheDocument();
  },
};
