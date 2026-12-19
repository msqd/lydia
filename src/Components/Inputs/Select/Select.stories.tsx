import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";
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
    await expect(await screen.findByRole("option", { name: "Half-Open" })).toHaveAttribute("aria-selected", "true");
  },
};

export const OpenNarrow: Story = {
  ...OpenWithIcons,
  globals: { viewport: { value: "mobile1" } },
  play: async (context) => {
    await OpenWithIcons.play?.(context);
    const list = await screen.findByRole("listbox");
    await waitFor(() => {
      const rect = list.getBoundingClientRect();
      expect(rect.left).toBeGreaterThanOrEqual(0);
      expect(rect.right).toBeLessThanOrEqual(window.innerWidth);
    });
  },
};

const insideBox = (overflow: string, boxClass: string): Story => ({
  args: { value: "half-open", options: iconOptions },
  decorators: [
    (Story) => (
      <div data-testid="box" className={`${overflow} ${boxClass} rounded-sm border border-dashed border-gray-400 p-2`}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const box = canvas.getByTestId("box").getBoundingClientRect();
    await userEvent.click(canvas.getByRole("button", { name: /State/ }));
    const list = await screen.findByRole("listbox");
    await expect(canvas.getByTestId("box")).not.toContainElement(list);
    const trigger = canvas.getByRole("button", { name: /State/ }).getBoundingClientRect();
    await waitFor(() => {
      const rect = list.getBoundingClientRect();
      expect(rect.width).toBeGreaterThanOrEqual(trigger.width);
      expect(rect.height).toBeGreaterThan(0);
      expect(rect.bottom).toBeGreaterThan(box.bottom);
      expect(rect.bottom).toBeLessThanOrEqual(window.innerHeight);
      expect(rect.right).toBeLessThanOrEqual(window.innerWidth);
    });
    const options = await screen.findAllByRole("option");
    for (const option of options) {
      const rect = option.getBoundingClientRect();
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      await expect(option.contains(hit)).toBe(true);
    }
  },
});

/** The list is taller than the box and still shows whole: it renders in a portal, outside the clipping box. */
export const InsideOverflowHidden: Story = insideBox("overflow-hidden", "h-14 w-64");

export const InsideOverflowXAuto: Story = insideBox("overflow-x-auto", "h-14 w-64");

/** At the bottom of the viewport the list flips above the trigger. */
export const FlipsAboveAtTheBottom: Story = {
  args: { value: "half-open", options: iconOptions },
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <div className="fixed bottom-2 left-2 w-64">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole("button", { name: /State/ });
    await userEvent.click(trigger);
    const list = await screen.findByRole("listbox");
    await waitFor(() => {
      expect(list.getBoundingClientRect().height).toBeGreaterThan(0);
      expect(list.getBoundingClientRect().bottom).toBeLessThanOrEqual(trigger.getBoundingClientRect().top);
    });
  },
};
