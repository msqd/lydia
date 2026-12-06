import type { Meta, StoryObj } from "@storybook/react-vite";
import { expectNoSidewaysScroll } from "./System.play.samples";
import { narrowFrameWidth, sampleSettings } from "./System.samples";
import { SystemSettings } from "./SystemSettings";

const meta: Meta<typeof SystemSettings> = {
  title: "Elements/System/SystemSettings",
  component: SystemSettings,
  parameters: { layout: "padded" },
  args: { data: sampleSettings },
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof SystemSettings>;

export const Default: Story = {};

export const Expanded: Story = {
  args: { initiallyExpanded: true },
};

export const Narrow: Story = {
  args: { initiallyExpanded: true },
  decorators: [(Story) => <div style={{ width: narrowFrameWidth }}>{Story()}</div>],
  play: ({ canvasElement }) => expectNoSidewaysScroll(canvasElement),
};
