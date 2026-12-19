import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";
import { Select, type SelectOption } from "./Select";

const stateOptions: SelectOption[] = [
  { value: "closed", label: "Closed" },
  { value: "half-open", label: "Half-Open" },
  { value: "open", label: "Open" },
];

const dot = (colour: string) => <span className={`block size-2.5 rounded-full ${colour}`} />;

const iconOptions: SelectOption[] = [
  { value: "closed", label: "Closed", icon: dot("bg-green-500") },
  { value: "half-open", label: "Half-Open", icon: dot("bg-amber-500") },
  { value: "open", label: "Open", icon: dot("bg-red-500") },
];

const meta = {
  title: "Components/Inputs/Select",
  component: Select,
  parameters: { layout: "centered" },
  tags: ["autodocs"],
  args: { label: "State", options: stateOptions, onChange: () => {} },
  decorators: [
    (Story) => (
      <div className="w-64 min-h-56">
        <Story />
      </div>
    ),
  ],
  render: function Render(args) {
    const [value, setValue] = useState(args.value);
    return <Select {...args} value={value} onChange={args.onChange && setValue} />;
  },
} satisfies Meta<typeof Select>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Selected: Story = { args: { value: "half-open" } };

export const WithIcons: Story = { args: { value: "half-open", options: iconOptions } };

export const SomeIconsMissing: Story = {
  args: { value: "open", options: [iconOptions[0], { value: "half-open", label: "Half-Open" }, iconOptions[2]] },
};

export const InvalidValue: Story = { args: { value: "unknown" } };

export const NoOptions: Story = { args: { options: [] } };

export const ReadOnly: Story = { args: { value: "open", onChange: undefined } };

export const NoVisibleLabel: Story = { args: { label: "", "aria-label": "State", value: "open" } };

export const OpenWithIcons: Story = {
  args: { value: "half-open", options: iconOptions },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /State/ }));
    await expect(within(canvasElement).getByRole("option", { name: "Half-Open" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  },
};

export const OpenNarrow: Story = {
  ...OpenWithIcons,
  globals: { viewport: { value: "mobile1" } },
};
