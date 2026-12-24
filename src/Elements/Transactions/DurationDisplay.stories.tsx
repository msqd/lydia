import { formatDuration } from "@msqd/lydia/Models/Formatting";
import { sampleTransactions } from "@msqd/lydia/Models/Transactions/transactions.samples";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { DurationDisplay } from "./DurationDisplay";

const meta = {
  title: "Elements/Transactions/DurationDisplay",
  component: DurationDisplay,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component: [
          "A transaction's duration with its TPDEX badge and cache indicator. Internal: the list and the detail",
          "render it, it is not part of the public API.",
          "",
          "The duration is written in the viewer's locale: milliseconds, seconds from 1 s, then minutes and hours.",
          'An abandoned transaction shows the "Abandoned" badge instead. Without a duration, no grade is estimated.',
        ].join("\n"),
      },
    },
  },
  args: { transaction: { ...sampleTransactions[0], responseTime: 120 } },
} satisfies Meta<typeof DurationDisplay>;

// Testing Library matches the rendered text with its no-break spaces collapsed to plain spaces.
const shown = (milliseconds: number): string => formatDuration(milliseconds).replace(/\u00a0/g, " ");

export default meta;
type Story = StoryObj<typeof meta>;

export const Milliseconds: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(shown(120))).toBeInTheDocument();
  },
};

export const Seconds: Story = {
  args: { transaction: { ...sampleTransactions[0], responseTime: 1234 } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(shown(1234))).toBeInTheDocument();
  },
};

export const Minutes: Story = {
  args: { transaction: { ...sampleTransactions[0], responseTime: 65_000 } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(shown(65_000))).toBeInTheDocument();
  },
};

export const Cached: Story = {
  args: { transaction: { ...sampleTransactions[0], responseTime: 8, cached: true, cacheStatus: "hit" } },
};

/** Nothing measured: a dash, announced "No duration", and no grade. */
export const NoDuration: Story = {
  args: { transaction: { ...sampleTransactions[0], responseTime: null, tpdex: undefined } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("img", { name: "No duration" })).toHaveTextContent("—");
    await expect(canvas.queryByRole("img", { name: /TPDEX/ })).not.toBeInTheDocument();
  },
};

export const MeasuredScoreWithoutDuration: Story = {
  args: { transaction: { ...sampleTransactions[0], responseTime: undefined, tpdex: 90 } },
};

export const Abandoned: Story = {
  args: {
    transaction: { ...sampleTransactions[0], status: "Abandoned", responseTime: undefined, tpdex: undefined },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Abandoned")).toBeVisible();
    await expect(canvas.queryByRole("img", { name: /TPDEX/ })).not.toBeInTheDocument();
  },
};
