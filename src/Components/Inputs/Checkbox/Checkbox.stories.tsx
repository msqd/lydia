import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";
import { Checkbox } from "./Checkbox";

const meta = {
  title: "Components/Inputs/Checkbox",
  component: Checkbox,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
  argTypes: {
    name: {
      description: "The name attribute for the checkbox input",
      control: "text",
    },
    label: {
      description: "The label text or node to display next to the checkbox",
      control: "text",
    },
    checked: {
      description: "Whether the checkbox is checked",
      control: "boolean",
    },
    disabled: {
      description: "Whether the checkbox is disabled",
      control: "boolean",
    },
    containerProps: {
      description: "Props to pass to the container div",
      control: { type: "object" },
    },
    labelProps: {
      description: "Props to pass to the label element",
      control: { type: "object" },
    },
  },
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    name: "default-checkbox",
    label: "Default Checkbox",
  },
};

export const Checked: Story = {
  args: {
    name: "checked-checkbox",
    label: "Checked Checkbox",
    defaultChecked: true,
  },
};

export const Indeterminate: Story = {
  args: {
    name: "indeterminate-checkbox",
    label: "Some, not all",
    indeterminate: true,
  },
};

export const Disabled: Story = {
  args: {
    name: "disabled-checkbox",
    label: "Disabled Checkbox",
    disabled: true,
  },
};

export const DisabledChecked: Story = {
  args: {
    name: "disabled-checked-checkbox",
    label: "Disabled Checked Checkbox",
    defaultChecked: true,
    disabled: true,
  },
};

export const WithCustomClassName: Story = {
  args: {
    name: "custom-class-checkbox",
    label: "Custom Class Checkbox",
    className: "accent-primary-500",
  },
};

export const Interactive: Story = {
  args: {
    name: "interactive-checkbox",
    label: "Interactive Checkbox",
  },
  render: (args) => {
    const [isChecked, setIsChecked] = useState(false);

    return (
      <div className="p-4">
        <Checkbox {...args} checked={isChecked} onChange={(e) => setIsChecked(e.target.checked)} />
        <div className="mt-4 text-sm text-gray-500">Current state: {isChecked ? "Checked" : "Unchecked"}</div>
      </div>
    );
  },
};

export const WithInteractionTest: Story = {
  args: {
    name: "test-checkbox",
    label: "Test Checkbox",
    onChange: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    // Find the checkbox input by its label
    const checkbox = canvas.getByLabelText("Test Checkbox");

    // Assert initial state
    expect(checkbox).not.toBeChecked();

    // Click the checkbox
    await userEvent.click(checkbox);

    // Assert the checkbox is now checked
    expect(checkbox).toBeChecked();

    // Verify the onChange handler was called
    expect(args.onChange).toHaveBeenCalled();

    // Click again to uncheck
    await userEvent.click(checkbox);

    // Assert the checkbox is now unchecked
    expect(checkbox).not.toBeChecked();
  },
};

/**
 * A click anywhere on the row ticks the box, whatever the container's classes: the label's overlay is anchored to
 * the container, so a `static` class (read as `relative`) cannot let it spill over the row around it. Hit-tested
 * in a browser, since jsdom does no hit testing.
 */
export const ClickAnywhereOnTheRow: Story = {
  tags: ["!dev", "!autodocs"],
  args: { name: "row-checkbox", label: "A row with a long enough label to hit" },
  play: async ({ canvasElement }) => {
    const box = within(canvasElement).getByRole("checkbox");
    const row = box.closest<HTMLElement>(".relative")!;
    const { right, top, bottom } = row.getBoundingClientRect();
    const middle = (top + bottom) / 2;
    // The gap between the box and its label is covered by nothing but the overlay.
    const gap = box.getBoundingClientRect().right + 6;
    for (const x of [gap, right - 1]) {
      const hit = document.elementFromPoint(x, middle);
      await expect(hit?.closest("label")?.htmlFor).toBe(box.id);
    }
  },
};

/** A `static` container class keeps the overlay on its own row: the button beside it receives its own click. */
export const StaticContainerKeepsNeighbourClickable: Story = {
  tags: ["!dev", "!autodocs"],
  args: { name: "static-checkbox", label: "Static container", containerProps: { className: "static w-auto min-w-0" } },
  render: (args) => (
    <div className="relative flex items-center gap-4 p-4">
      <Checkbox {...args} />
      <button type="button">neighbour</button>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const button = canvas.getByRole("button", { name: "neighbour" });
    const { left, top, width, height } = button.getBoundingClientRect();
    await expect(document.elementFromPoint(left + width / 2, top + height / 2)).toBe(button);
    // The row's own corner still ticks the box.
    const box = canvas.getByRole("checkbox");
    const container = box.closest<HTMLElement>("div.flex")!.parentElement!;
    const rect = container.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.right - 1, rect.top + rect.height / 2);
    await expect(hit?.closest("label")?.htmlFor).toBe(box.id);
  },
};
