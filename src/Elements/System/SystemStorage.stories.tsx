import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { expectNoSidewaysScroll } from "./System.play.samples";
import { longBackend, narrowFrameWidth, sampleStorage } from "./System.samples";
import { SystemStorage } from "./SystemStorage";

const meta: Meta<typeof SystemStorage> = {
  title: "Elements/System/SystemStorage",
  component: SystemStorage,
  parameters: { layout: "padded" },
  args: sampleStorage,
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof SystemStorage>;

export const Default: Story = {};

export const NoCounts: Story = {
  args: { backend: "SQLite", url: "sqlite:///harp.db", counts: {} },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("No stored items")).toBeVisible();
    await expect(canvas.getByText("sqlite:///harp.db")).toBeVisible();
  },
};

export const Narrow: Story = {
  args: { backend: longBackend },
  decorators: [(Story) => <div style={{ width: narrowFrameWidth }}>{Story()}</div>],
  play: ({ canvasElement }) => expectNoSidewaysScroll(canvasElement),
};

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

export const Sampled: Story = {
  args: {
    counts: { transactions: 1284930, messages: 2569860, blobs: 0, "dead-letter queue": 12 },
    sampledAt: { transactions: ago(7), messages: ago(7), blobs: ago(7) },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByText("7 minutes ago")).toHaveLength(3);
    await expect(canvas.getByText(/^None recorded as of /)).toBeVisible();
  },
};

/** A long age and sentence in the narrowest card, on a 320 px screen: a long title leaves the age its own line. */
export const SampledNarrow: Story = {
  args: {
    counts: { transactions: 1284930, blobs: 0, "oldest unacknowledged dead-letter messages": 12 },
    sampledAt: {
      transactions: ago(60 * 24 * 800),
      blobs: ago(60 * 24 * 800),
      "oldest unacknowledged dead-letter messages": ago(60 * 24 * 45),
    },
  },
  parameters: { viewport: { options: { small: { name: "320px", styles: { width: "320px", height: "844px" } } } } },
  globals: { viewport: { value: "small" } },
  play: async ({ canvasElement }) => {
    await expectNoSidewaysScroll(canvasElement);
    const times = canvasElement.querySelectorAll("time");
    await expect(times).toHaveLength(3);
    for (const time of times) {
      const card = time.closest("div.flex-col") as HTMLElement;
      const age = time.getBoundingClientRect();
      const title = within(card).getByRole("heading").getBoundingClientRect();
      await expect(age.right).toBeLessThanOrEqual(card.getBoundingClientRect().right + 0.5);
      await expect(age.left >= title.right || age.top >= title.bottom).toBe(true);
    }
  },
};
