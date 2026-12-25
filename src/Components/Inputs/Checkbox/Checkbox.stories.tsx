import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ComponentProps, useState } from "react";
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
 * A click anywhere on the row ticks the box: the container `containerProps` styles, the gap between box and label
 * included. Hit-tested in a browser, since jsdom does no hit testing.
 */
export const ClickAnywhereOnTheRow: Story = {
  tags: ["!dev", "!autodocs"],
  args: { name: "row-checkbox", label: "A row with a long enough label to hit" },
  play: async ({ canvasElement }) => {
    const box = within(canvasElement).getByRole("checkbox");
    // The checkbox's own root: the container `containerProps` reaches.
    const row = canvasElement.firstElementChild!;
    const { left, right, top, bottom } = row.getBoundingClientRect();
    const middle = (top + bottom) / 2;
    // The gap between the box and its label is covered by nothing but the overlay.
    const gap = box.getBoundingClientRect().right + 6;
    for (const [x, y] of [
      [gap, middle],
      [right - 1, middle],
      [right - 1, top + 1],
      [left + 1, bottom - 1],
    ] satisfies [number, number][]) {
      const hit = document.elementFromPoint(x, y);
      await expect(hit?.closest("label")?.htmlFor).toBe(box.id);
    }
  },
};

/** The ways a consumer's container classes or style can set its position, each beside a button of its own. */
const containerCases: { name: string; containerProps: ComponentProps<"div"> }[] = [
  { name: "sm:static", containerProps: { className: "sm:static" } },
  { name: "max-sm:static", containerProps: { className: "max-sm:static" } },
  { name: "!static", containerProps: { className: "!static" } },
  { name: "style static", containerProps: { style: { position: "static" } } },
  { name: "contents", containerProps: { className: "contents" } },
  { name: "static", containerProps: { className: "static" } },
  { name: "absolute", containerProps: { className: "absolute" } },
  { name: "fixed", containerProps: { className: "fixed w-auto" } },
  { name: "sticky", containerProps: { className: "sticky" } },
];

const testWidths = {
  options: {
    phone390: { name: "390 px", styles: { width: "390px", height: "844px" }, type: "mobile" },
    desktop1280: { name: "1280 px", styles: { width: "1280px", height: "800px" }, type: "desktop" },
  },
} as const;

/**
 * Whatever position the consumer gives the container, the label's overlay stays on the checkbox's own row: the
 * button beside it receives its own click, and the label still ticks the box.
 */
const ContainerPositionKeepsNeighbourClickable = (width: number): Story => ({
  tags: ["!dev", "!autodocs"],
  args: { name: "positioned" },
  parameters: { layout: "padded", viewport: testWidths },
  render: () => (
    <div>
      {containerCases.map(({ name, containerProps }) => (
        // Tall enough to hold an absolute or fixed row under its button.
        <div key={name} className="relative h-16">
          <button type="button">{name} neighbour</button>
          <Checkbox name={name} label={`${name} box`} containerProps={containerProps} />
        </div>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    await expect(window.innerWidth).toBe(width);
    const canvas = within(canvasElement);
    const centre = (element: Element) => {
      const { left, top, width, height } = element.getBoundingClientRect();
      return document.elementFromPoint(left + width / 2, top + height / 2);
    };
    for (const { name } of containerCases) {
      const button = canvas.getByRole("button", { name: `${name} neighbour` });
      await expect(centre(button), name).toBe(button);
      const box = canvas.getByRole("checkbox", { name: `${name} box` });
      await userEvent.click(button);
      await expect(box, name).not.toBeChecked();
      await expect(centre(canvas.getByText(`${name} box`))?.closest("label")?.htmlFor, name).toBe(box.id);
    }
  },
});

export const ContainerPositionKeepsNeighbourClickableAt390: Story = {
  ...ContainerPositionKeepsNeighbourClickable(390),
  globals: { viewport: { value: "phone390" } },
};

export const ContainerPositionKeepsNeighbourClickableAt1280: Story = {
  ...ContainerPositionKeepsNeighbourClickable(1280),
  globals: { viewport: { value: "desktop1280" } },
};

/** Container layouts that leave room around the row, each with the point of a click outside the row. */
const clickAreaCases: {
  name: string;
  containerProps: ComponentProps<"div">;
  point: (container: DOMRect) => [number, number];
}[] = [
  { name: "p-4 padding", containerProps: { className: "p-4" }, point: ({ left, top }) => [left + 4, top + 4] },
  {
    name: "h-16 items-center, above the row",
    containerProps: { className: "h-16 items-center" },
    point: ({ left, top, width }) => [left + width / 2, top + 2],
  },
  {
    name: "unfilled grid track",
    containerProps: { className: "grid grid-cols-[1fr_6rem]" },
    point: ({ right, top, height }) => [right - 4, top + height / 2],
  },
];

const clickAreaChanges = fn();
const clickAreaNeighbourClicks = fn();

/**
 * A click anywhere in the container ticks the box once and focuses it, the room the consumer's classes leave around
 * the row included. A click on the box or the label ticks it once, and the button beside the container keeps its own.
 */
const ClickAnywhereInTheContainer = (width: number): Story => ({
  tags: ["!dev", "!autodocs"],
  args: { name: "click-area" },
  parameters: { layout: "padded", viewport: testWidths },
  render: () => (
    <div className="space-y-4">
      {clickAreaCases.map(({ name, containerProps }) => (
        <div key={name} className="flex items-center gap-x-2">
          <button type="button" onClick={() => clickAreaNeighbourClicks(name)}>
            {name} neighbour
          </button>
          <Checkbox
            name={name}
            label={`${name} box`}
            onChange={() => clickAreaChanges(name)}
            containerProps={{ ...containerProps, "data-testid": `${name} container` } as ComponentProps<"div">}
          />
        </div>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    await expect(window.innerWidth).toBe(width);
    const canvas = within(canvasElement);
    const atCentre = (element: Element) => {
      const { left, top, width, height } = element.getBoundingClientRect();
      return document.elementFromPoint(left + width / 2, top + height / 2);
    };
    const changesOf = (name: string) => clickAreaChanges.mock.calls.filter(([changed]) => changed === name).length;
    clickAreaChanges.mockClear();
    clickAreaNeighbourClicks.mockClear();

    for (const { name, point } of clickAreaCases) {
      const box = canvas.getByRole("checkbox", { name: `${name} box` });
      const container = canvas.getByTestId(`${name} container`);

      const neighbour = canvas.getByRole("button", { name: `${name} neighbour` });
      const onNeighbour = atCentre(neighbour);
      await expect(onNeighbour, name).toBe(neighbour);
      await userEvent.click(onNeighbour!);
      await expect(clickAreaNeighbourClicks, name).toHaveBeenLastCalledWith(name);
      await expect(box, name).not.toBeChecked();

      const [x, y] = point(container.getBoundingClientRect());
      const outsideTheRow = document.elementFromPoint(x, y);
      // The point lies in the container itself, outside the row its label's overlay covers.
      await expect(outsideTheRow, name).toBe(container);
      await userEvent.click(outsideTheRow!);
      await expect(box, name).toBeChecked();
      await expect(box, name).toHaveFocus();
      await expect(changesOf(name), name).toBe(1);

      await userEvent.click(atCentre(box)!);
      await expect(box, name).not.toBeChecked();
      await expect(changesOf(name), name).toBe(2);

      await userEvent.click(atCentre(canvas.getByText(`${name} box`))!);
      await expect(box, name).toBeChecked();
      await expect(changesOf(name), name).toBe(3);
    }
  },
});

export const ClickAnywhereInTheContainerAt390: Story = {
  ...ClickAnywhereInTheContainer(390),
  globals: { viewport: { value: "phone390" } },
};

export const ClickAnywhereInTheContainerAt1280: Story = {
  ...ClickAnywhereInTheContainer(1280),
  globals: { viewport: { value: "desktop1280" } },
};
