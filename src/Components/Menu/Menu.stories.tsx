import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";
import { Menu } from "./Menu";

const meta = {
  title: "Components/Menu",
  component: Menu,
  tags: ["autodocs"],
  parameters: { layout: "centered" },
  args: {
    trigger: "Actions",
    items: [
      { label: "Rename", onClick: fn().mockName("rename") },
      { label: "Duplicate", onClick: fn().mockName("duplicate") },
      { label: "Open in a new page", href: "#new-page" },
      { label: "Delete", onClick: fn().mockName("delete") },
    ],
  },
  // Room under the trigger for the open panel, so the capture and the axe run see all of it.
  decorators: [
    (Story) => (
      <div className="h-64 w-80">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Menu>;

export default meta;
type Story = StoryObj<typeof meta>;

const openMenu = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement);
  await userEvent.click(canvas.getByRole("button", { name: "Actions" }));
  await waitFor(() => expect(canvas.getByRole("menu")).not.toHaveAttribute("data-transition"));
};

/** Closed: a secondary button announcing a menu. */
export const Default: Story = {};

/** Open: the panel lines up with the trigger's left edge. */
export const Open: Story = {
  play: async ({ canvasElement }) => {
    await openMenu(canvasElement);
  },
};

/** The panel lines up with the trigger's right edge, for a trigger at the right of its container. */
export const AlignedRight: Story = {
  args: { align: "right" },
  decorators: [
    (Story) => (
      <div className="flex h-64 w-80 justify-end">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    await openMenu(canvasElement);
  },
};

/** No items: the trigger is disabled. */
export const NoItems: Story = {
  args: { items: [] },
};

/** An item with neither `onClick` nor `href` is disabled and skipped by the arrow keys. */
export const DisabledItem: Story = {
  args: {
    items: [
      { label: "Rename", onClick: fn().mockName("rename") },
      { label: "Archive (unavailable)" },
      { label: "Delete", onClick: fn().mockName("delete") },
    ],
  },
  play: async ({ canvasElement }) => {
    await openMenu(canvasElement);
  },
};

/** Opens with the keyboard, walks the items and runs one. */
export const KeyboardUse: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Actions" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(canvas.getByRole("menu")).toHaveAttribute("aria-activedescendant"));
    await userEvent.keyboard("{ArrowDown}{Enter}");
    const duplicate = args.items?.[1]?.onClick;
    await waitFor(() => expect(duplicate).toHaveBeenCalledOnce());
  },
};
