import { ToastProvider } from "@msqd/lydia/Components/Toast";
import { sampleDetailedTransaction } from "@msqd/lydia/Elements/Transactions/TransactionsDetailPage.samples";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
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

const abandoned = {
  ...sampleDetailedTransaction,
  status: "Abandoned",
  responseTime: undefined,
  tpdex: undefined,
} as const;

export const Abandoned: Story = {
  args: { transaction: abandoned },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /Abandoned/ }));
    await expect(canvas.getAllByText("Abandoned")).toHaveLength(2);
    await expect(canvas.getByText("No end was recorded for this transaction.")).toBeVisible();
    await expect(canvas.queryByText("TPDEX")).not.toBeInTheDocument();
  },
};

/** A transaction that never finished recording, with no response: the section stays and says so. */
export const AbandonedWithoutResponse: Story = {
  args: { transaction: { ...abandoned, httpResponseStatusCode: null, response: null } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("button", { name: "Response" })).toHaveAttribute("aria-expanded", "true");
    await expect(canvas.getByText("No response was recorded.")).toBeVisible();
  },
};

/** A running transaction, its response not received yet. */
export const PendingWithoutResponse: Story = {
  args: {
    transaction: {
      ...sampleDetailedTransaction,
      status: "Pending",
      httpResponseStatusCode: null,
      responseTime: undefined,
      tpdex: undefined,
      response: undefined,
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("No response yet.")).toBeVisible();
  },
};

export const AbandonedWithoutStatusCode: Story = {
  args: { transaction: { ...abandoned, httpResponseStatusCode: null } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /Abandoned/ }));
    await expect(canvas.getByRole("img", { name: "No status code" })).toBeVisible();
  },
};

/**
 * On a phone the path is cut to fit on the first line, and the status and the duration stay whole below it: together
 * on a second line when they fit, else the duration on a third, as with this long reason phrase.
 */
export const Phone: Story = {
  args: {
    transaction: {
      ...sampleDetailedTransaction,
      httpRequestMethod: "DELETE",
      url: "/v2/organizations/8f14e45f-ceea-467f-a830-3c1f5ad2e6b1/invoices/2026-000482/line-items?limit=100",
      apiName: "billing-api",
      httpResponseStatusCode: 431,
      responseTime: 3_900_000,
      tpdex: undefined,
      cacheStatus: "bypass",
    },
  },
  parameters: { viewport: { options: { phone: { name: "Phone", styles: { width: "390px", height: "844px" } } } } },
  globals: { viewport: { value: "phone" } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const header = canvas.getByRole("button", { name: /DELETE/ });
    const line = header.firstElementChild as HTMLElement;
    const { right } = line.getBoundingClientRect();

    for (const element of [
      within(header).getByTestId("method-badge-DELETE"),
      within(header).getByTestId("status-badge-431"),
      within(header).getByText(/min/),
    ]) {
      await expect(element.getBoundingClientRect().right).toBeLessThanOrEqual(right);
    }

    // The path does not fit: its line is the one that is cut.
    // The path carries the whole URL as its title; around it, the summary, then the line that holds it.
    const [path] = within(header).getAllByTitle(/organizations/);
    const request = path!.parentElement?.parentElement as HTMLElement;
    await expect(getComputedStyle(request).textOverflow).toBe("ellipsis");
    await expect(request.scrollWidth).toBeGreaterThan(request.clientWidth);
    await expect(line.scrollWidth).toBe(line.clientWidth);
  },
};
