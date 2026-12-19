import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ReactNode, useState } from "react";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";
import { Dialog } from "../../Dialog/Dialog";
import { Drawer } from "../../Dialog/Drawer";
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

/** A wide row in a narrow sideways-scrolling box: the trigger starts visible and can be scrolled out of view. */
const scrollableRow = (Story: () => ReactNode) => (
  <div data-testid="box" className="w-64 overflow-x-auto rounded-sm border border-dashed border-gray-400 p-2">
    <div className="flex w-[900px] items-start gap-4">
      <div className="w-56 shrink-0">
        <Story />
      </div>
      <p className="w-[600px] shrink-0 text-sm text-gray-500">Scroll sideways: the state picker leaves the box.</p>
    </div>
  </div>
);

const optionHitsOnList = async () => {
  for (const option of await screen.findAllByRole("option")) {
    const rect = option.getBoundingClientRect();
    await expect(
      option.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)),
    ).toBe(true);
  }
};

/** Scrolling the box until the trigger is out of view closes the list: no option keeps the hit outside the box. */
export const ClosesWhenTriggerScrollsOut: Story = {
  args: { value: "half-open", options: iconOptions },
  decorators: [scrollableRow],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const box = canvas.getByTestId("box");
    const trigger = canvas.getByRole("button", { name: /State/ });
    await userEvent.click(trigger);
    await optionHitsOnList();
    const rects = (await screen.findAllByRole("option")).map((option) => option.getBoundingClientRect());

    box.scrollLeft = box.scrollWidth;
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    await expect(canvas.getByRole("button", { name: /State/ })).toHaveAttribute("aria-expanded", "false");
    for (const rect of rects) {
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      await expect(hit?.closest('[role="option"]') ?? null).toBeNull();
    }

    // Back in view, the trigger opens a whole list again.
    box.scrollLeft = 0;
    await userEvent.click(canvas.getByRole("button", { name: /State/ }));
    await screen.findByRole("listbox");
    await optionHitsOnList();
  },
};

/** Scrolls the box to its far end and waits for the list to close. */
const scrollTriggerOut = async (box: HTMLElement) => {
  box.scrollLeft = box.scrollWidth;
  await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
};

/**
 * A keyboard user's list closing on scroll-out: focus goes back to the trigger (WCAG 2.4.3), which stays out of
 * view: the focus move does not scroll it back.
 */
export const ScrollOutReturnsFocusToTrigger: Story = {
  args: { value: "half-open", options: iconOptions },
  decorators: [scrollableRow],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const box = canvas.getByTestId("box");
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: /State/ })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    const list = await screen.findByRole("listbox");
    await waitFor(() => expect(list.contains(document.activeElement)).toBe(true));

    await scrollTriggerOut(box);
    const trigger = canvas.getByRole("button", { name: /State/ });
    await waitFor(() => expect(document.activeElement).toBe(trigger));
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(box.scrollLeft).toBe(box.scrollWidth - box.clientWidth);
  },
};

/** A list closing on scroll-out while focus is elsewhere (moved away by a pointer user) leaves focus where it is. */
export const ScrollOutLeavesOutsideFocus: Story = {
  args: { value: "half-open", options: iconOptions },
  decorators: [
    scrollableRow,
    (Story) => (
      <>
        <Story />
        <input aria-label="Notes" className="mt-4 rounded-sm border border-gray-300 px-2 py-1" />
      </>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const box = canvas.getByTestId("box");
    await userEvent.click(canvas.getByRole("button", { name: /State/ }));
    await screen.findByRole("listbox");
    const notes = canvas.getByRole("textbox", { name: "Notes" });
    notes.focus();
    await expect(screen.getByRole("listbox")).toBeInTheDocument();

    await scrollTriggerOut(box);
    await expect(notes).toHaveFocus();
  },
};

/** The page scrolling with the trigger still in view keeps the list open and anchored under it. */
export const StaysOpenOnPageScroll: Story = {
  args: { value: "half-open", options: iconOptions },
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <div className="h-[200vh] w-64 p-4 pt-24">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole("button", { name: /State/ });
    await userEvent.click(trigger);
    const list = await screen.findByRole("listbox");
    window.scrollTo(0, 40);
    await waitFor(() => expect(window.scrollY).toBeGreaterThan(0));
    await waitFor(() =>
      expect(list.getBoundingClientRect().top).toBeGreaterThanOrEqual(trigger.getBoundingClientRect().bottom),
    );
    await expect(screen.getByRole("listbox")).toBe(list);
    await expect(Math.abs(list.getBoundingClientRect().top - trigger.getBoundingClientRect().bottom)).toBeLessThan(12);
    await optionHitsOnList();
    window.scrollTo(0, 0);
  },
};

const picksInOverlay: Story["play"] = async ({ canvasElement }) => {
  await userEvent.click(within(canvasElement).getByRole("button", { name: "Open" }));
  const dialog = await screen.findByRole("dialog");
  const trigger = within(dialog).getByRole("button", { name: /State/ });
  // A drawer slides in: wait until its content is in the viewport.
  await waitFor(() => expect(trigger.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth));
  await userEvent.click(trigger);
  await screen.findByRole("listbox");
  await optionHitsOnList();
  await userEvent.click(await screen.findByRole("option", { name: "Open" }));
  await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  await expect(trigger).toHaveTextContent("Open");
  await expect(screen.getByRole("dialog")).toBeInTheDocument();
  await expect(dialog.contains(document.activeElement)).toBe(true);
};

export const InsideDialog: Story = {
  args: { value: "half-open", options: iconOptions },
  render: function Render(args) {
    const [isOpen, setIsOpen] = useState(false);
    const [value, setValue] = useState(args.value);
    return (
      <>
        <button type="button" onClick={() => setIsOpen(true)}>
          Open
        </button>
        <Dialog isOpen={isOpen} onClose={() => setIsOpen(false)} title="Dialog">
          <Select {...args} value={value} onChange={setValue} />
        </Dialog>
      </>
    );
  },
  play: picksInOverlay,
};

export const InsideDrawer: Story = {
  args: { value: "half-open", options: iconOptions },
  parameters: { layout: "fullscreen" },
  render: function Render(args) {
    const [isOpen, setIsOpen] = useState(false);
    const [value, setValue] = useState(args.value);
    return (
      <>
        <button type="button" onClick={() => setIsOpen(true)}>
          Open
        </button>
        <Drawer isOpen={isOpen} onClose={() => setIsOpen(false)} title="Drawer">
          <Select {...args} value={value} onChange={setValue} />
        </Drawer>
      </>
    );
  },
  play: picksInOverlay,
};

/** Inside a dialog, a keyboard user's list closing on scroll-out hands focus to the trigger: it stays in the dialog. */
export const ScrollOutInsideDialogKeepsFocus: Story = {
  args: { value: "half-open", options: iconOptions },
  render: function Render(args) {
    const [isOpen, setIsOpen] = useState(false);
    const [value, setValue] = useState(args.value);
    return (
      <>
        <button type="button" onClick={() => setIsOpen(true)}>
          Open
        </button>
        <Dialog isOpen={isOpen} onClose={() => setIsOpen(false)} title="Dialog">
          {scrollableRow(() => (
            <Select {...args} value={value} onChange={setValue} />
          ))}
        </Dialog>
      </>
    );
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Open" }));
    const dialog = await screen.findByRole("dialog");
    const trigger = within(dialog).getByRole("button", { name: /State/ });
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    const list = await screen.findByRole("listbox");
    await waitFor(() => expect(list.contains(document.activeElement)).toBe(true));

    await scrollTriggerOut(within(dialog).getByTestId("box"));
    await waitFor(() => expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: /State/ })));
    await expect(screen.getByRole("dialog")).toBe(dialog);
  },
};
