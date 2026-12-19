import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { expectNoSidewaysScroll } from "./System.play.samples";
import { longVersion, narrowFrameWidth, sampleDependencies } from "./System.samples";
import { SystemDependencies } from "./SystemDependencies";

const meta: Meta<typeof SystemDependencies> = {
  title: "Elements/System/SystemDependencies",
  component: SystemDependencies,
  parameters: { layout: "padded" },
  args: { dependencies: sampleDependencies },
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof SystemDependencies>;

export const Default: Story = {};

export const Empty: Story = {
  args: { dependencies: [] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("No dependencies")).toBeVisible();
  },
};

export const Narrow: Story = {
  args: { dependencies: [...sampleDependencies, { name: "harp-proxy-dev", version: longVersion }] },
  decorators: [(Story) => <div style={{ width: narrowFrameWidth }}>{Story()}</div>],
  play: ({ canvasElement }) => expectNoSidewaysScroll(canvasElement),
};
