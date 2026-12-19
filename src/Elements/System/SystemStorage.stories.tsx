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
