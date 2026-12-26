import { ToastProvider } from "@msqd/lydia/Components/Toast";
import { sampleDetailedTransaction } from "@msqd/lydia/Elements/Transactions/TransactionsDetailPage.samples";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { TransactionMetadata } from "./TransactionMetadata";

const streamed = {
  ...sampleDetailedTransaction,
  httpRequestMethod: "POST",
  url: "/v1/chat/completions",
  apiName: "llm-api",
  httpResponseStatusCode: 200,
  status: "Successful",
  responseTime: 4000,
  ttfb: 120,
  tpdex: 91,
  client: "harp-proxy",
  userAgentOriginal: "openai-python/1.58.1",
  networkPeerAddress: undefined,
  tags: undefined,
  cacheStatus: undefined,
  cached: undefined,
} as const;

const meta = {
  title: "Elements/Transactions/TransactionMetadata",
  component: TransactionMetadata,
  tags: ["autodocs"],
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component:
          "What one transaction was, apart from its messages: a top line that folds out into its fields. The time to first byte, when recorded, shows under the duration with a bar for its share of it.",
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
  args: { transaction: streamed, defaultOpen: true },
} satisfies Meta<typeof TransactionMetadata>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The Duration field, its bar and the width its fill takes of the bar's. */
function durationField(canvasElement: HTMLElement) {
  const field = within(canvasElement).getByText("Duration").parentElement as HTMLElement;
  const bar = field.querySelector<HTMLElement>('div[aria-hidden="true"]');
  const fill = bar?.firstElementChild?.getBoundingClientRect().width;

  return { field: within(field), bar, fill };
}

/** A streamed response: the first byte came long before the last one. */
export const TimeToFirstByte: Story = {
  play: async ({ canvasElement }) => {
    const { field, bar, fill } = durationField(canvasElement);
    await expect(field.getByText("120 ms to first byte")).toBeVisible();
    await expect(bar).toBeVisible();
    await expect(fill).toBeGreaterThan(0);
    await expect(fill).toBeLessThan((bar as HTMLElement).getBoundingClientRect().width / 10);
  },
};

/** A share too small to draw to scale still shows as a mark. */
export const TinyShare: Story = {
  args: { transaction: { ...streamed, responseTime: 100_000, ttfb: 1 } },
  play: async ({ canvasElement }) => {
    const { fill } = durationField(canvasElement);
    await expect(fill).toBeGreaterThanOrEqual(2);
  },
};

export const ZeroTimeToFirstByte: Story = {
  args: { transaction: { ...streamed, ttfb: 0 } },
  play: async ({ canvasElement }) => {
    const { bar, fill } = durationField(canvasElement);
    await expect(bar).toBeVisible();
    await expect(fill).toBe(0);
  },
};

/** A first byte longer than the duration is no share of it: it is written, without a bar. */
export const LongerThanTheDuration: Story = {
  args: { transaction: { ...streamed, responseTime: 100 } },
  play: async ({ canvasElement }) => {
    const { field, bar } = durationField(canvasElement);
    await expect(field.getByText("120 ms to first byte")).toBeVisible();
    await expect(bar).toBeNull();
  },
};

export const Abandoned: Story = {
  args: { transaction: { ...streamed, status: "Abandoned", responseTime: undefined, tpdex: undefined } },
  play: async ({ canvasElement }) => {
    const { field, bar } = durationField(canvasElement);
    await expect(field.getByText("Abandoned")).toBeVisible();
    await expect(field.getByText("120 ms to first byte")).toBeVisible();
    await expect(bar).toBeNull();
  },
};

export const Phone: Story = {
  parameters: { viewport: { options: { phone: { name: "Phone", styles: { width: "320px", height: "844px" } } } } },
  globals: { viewport: { value: "phone" } },
  play: async ({ canvasElement }) => {
    const { field, bar } = durationField(canvasElement);
    await expect(field.getByText("120 ms to first byte")).toBeVisible();
    const { right } = (bar as HTMLElement).getBoundingClientRect();
    await expect(right).toBeLessThanOrEqual(canvasElement.getBoundingClientRect().right);
  },
};

/** No client was recorded: the field is left out. */
export const WithoutClient: Story = {
  args: { transaction: { ...streamed, client: null } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("Created")).toBeVisible();
    await expect(within(canvasElement).queryByText("Client")).toBeNull();
  },
};

export const EveryField: Story = {
  args: {
    transaction: { ...streamed, cacheStatus: "hit", networkPeerAddress: "192.168.1.100" },
    tags: { env: "production" },
  },
  play: async ({ canvasElement }) => {
    for (const field of ["Cache Status", "Client", "User Agent", "Peer Address", "Tags"]) {
      await expect(within(canvasElement).getByText(field)).toBeVisible();
    }
  },
};
