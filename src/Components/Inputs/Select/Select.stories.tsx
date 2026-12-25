import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ReactNode, useState } from "react";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";
import { Dialog } from "../../Dialog/Dialog";
import { Drawer } from "../../Dialog/Drawer";
import { Select, type SelectOption } from "./Select";
import { expectListAtTrigger } from "./Select.play.samples";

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
  args: { value: "open", options: [iconOptions[0]!, { value: "half-open", label: "Half-Open" }, iconOptions[2]!] },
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

const manyOptions: SelectOption[] = Array.from({ length: 30 }, (_, index) => ({
  value: `option-${index + 1}`,
  label: `Option ${index + 1}`,
}));

/** Thirty options: the list is at most 16rem tall, stays on screen and scrolls. */
export const ManyOptionsFitTheScreen: Story = {
  args: { options: manyOptions, value: "option-1" },
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <div className="fixed top-24 left-8 w-64">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole("button", { name: /State/ });
    await userEvent.click(trigger);
    const list = await screen.findByRole("listbox");
    await expectListAtTrigger(list, trigger);
    const rect = list.getBoundingClientRect();
    await expect(rect.height).toBeLessThanOrEqual(16 * 16 + 1);
    await expect(rect.bottom).toBeLessThanOrEqual(document.documentElement.clientHeight - 8 + 1);
    await expect(list.scrollHeight).toBeGreaterThan(list.clientHeight);
  },
};

const longOptions: SelectOption[] = [
  ...stateOptions,
  { value: "forced", label: "Forced open by the operator for maintenance" },
];

/**
 * A trigger near the right edge of the screen with a long option: the list does not fit to the trigger's right, so its
 * right edge sits on the trigger's (bottom-end) and the long option shows whole.
 */
export const LongOptionAtTheRightEdge: Story = {
  args: {
    options: longOptions,
    value: "closed",
  },
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <div className="fixed top-8 right-4 w-40">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole("button", { name: /State/ });
    await userEvent.click(trigger);
    const list = await screen.findByRole("listbox");
    await expectListAtTrigger(list, trigger);
    await expect(Math.abs(list.getBoundingClientRect().right - trigger.getBoundingClientRect().right)).toBeLessThan(1);
    const label = within(screen.getByRole("option", { name: /Forced open/ })).getByText(/Forced open/);
    await expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth);
    const rect = label.getBoundingClientRect();
    await expect(rect.left).toBeGreaterThanOrEqual(0);
    await expect(rect.right).toBeLessThanOrEqual(document.documentElement.clientWidth);
    await optionHitsOnList();
  },
};

/**
 * Right to left, the list's right edge sits on the trigger's when it fits (`centred`); near the screen's left edge
 * (`at-left`), where it does not, its left edge sits on the trigger's.
 */
export const RightToLeftAlignsToTheRightEdge: Story = {
  args: { options: longOptions, value: "closed" },
  parameters: { layout: "fullscreen" },
  render: function Render(args) {
    const [value, setValue] = useState(args.value);
    return (
      <div dir="rtl">
        {[
          ["centred", "fixed top-8 left-[calc(50%-5rem)] w-40"],
          ["at-left", "fixed top-40 left-4 w-40"],
        ].map(([name, position]) => (
          <div key={name} data-testid={name} className={position}>
            <Select {...args} label={`State ${name}`} value={value} onChange={setValue} />
          </div>
        ))}
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    for (const [name, edge] of [
      ["centred", "right"],
      ["at-left", "left"],
    ] as const) {
      const trigger = within(within(canvasElement).getByTestId(name)).getByRole("button");
      await userEvent.click(trigger);
      const list = await screen.findByRole("listbox");
      await expectListAtTrigger(list, trigger);
      await expect(list.getBoundingClientRect().width).toBeGreaterThan(trigger.getBoundingClientRect().width + 20);
      await expect(Math.abs(list.getBoundingClientRect()[edge] - trigger.getBoundingClientRect()[edge])).toBeLessThan(
        1,
      );
      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    }
  },
};

/**
 * Left, right and top of the open list on every frame from the one it first paints in until `count` frames later; a
 * frame where it is not laid out yet (no width) is left out.
 */
const listFrames = (count: number) =>
  new Promise<{ left: number; right: number; top: number }[]>((resolve) => {
    const frames: { left: number; right: number; top: number }[] = [];
    const sample = (list: Element) => {
      const rect = list.getBoundingClientRect();
      if (rect.width > 0) frames.push({ left: rect.left, right: rect.right, top: rect.top });
    };
    const observer = new MutationObserver(() => {
      const list = document.querySelector('[role="listbox"]');
      if (!list) return;
      observer.disconnect();
      sample(list);
      let left = count;
      const next = () => {
        sample(list);
        if (--left > 0) requestAnimationFrame(next);
        else resolve(frames);
      };
      requestAnimationFrame(next);
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });

/**
 * A trigger 4 px from the screen's left edge: the list is pinned 8 px from it from the first frame it paints on, wide
 * as the trigger at least; it never jumps sideways on opening.
 */
export const NoJumpOnOpeningAtTheLeftEdge: Story = {
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <div className="fixed top-8 left-1 w-40">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole("button", { name: /State/ });
    const frames = listFrames(6);
    await userEvent.click(trigger);
    const painted = await frames;
    await expect(painted.length).toBeGreaterThanOrEqual(2);
    for (const frame of painted) {
      await expect(Math.abs(frame.left - painted[0]!.left)).toBeLessThanOrEqual(1);
      await expect(Math.abs(frame.right - painted[0]!.right)).toBeLessThanOrEqual(1);
    }
    const list = screen.getByRole("listbox");
    await expectListAtTrigger(list, trigger);
    await expect(list.getBoundingClientRect().left).toBeCloseTo(8, 0);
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

/** No option takes a hit, neither where they were (`rects`) nor where they are now. */
const noOptionHit = async (list: HTMLElement, rects: DOMRect[]) => {
  const now = [...list.querySelectorAll('[role="option"]')].map((option) => option.getBoundingClientRect());
  for (const rect of [...rects, ...now]) {
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    await expect(hit?.closest('[role="option"]') ?? null).toBeNull();
  }
};

/** Scrolls the box to its far end, the trigger fully out of view, and waits for the open list to hide. */
const scrollTriggerOut = async (box: HTMLElement, list: HTMLElement) => {
  box.scrollLeft = box.scrollWidth;
  await waitFor(() => expect(list).not.toBeVisible());
};

/** Waits a few frames, long enough for the intersection observer to have answered. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 300));

/**
 * Scrolling the box until the trigger is out of view hides the list (no option keeps the hit outside the box); it
 * stays open and shows again, anchored under the trigger, once the trigger is back.
 */
export const HidesWhileTriggerScrolledOut: Story = {
  args: { value: "half-open", options: iconOptions },
  decorators: [scrollableRow],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const box = canvas.getByTestId("box");
    const trigger = canvas.getByRole("button", { name: /State/ });
    await userEvent.click(trigger);
    const list = await screen.findByRole("listbox");
    await optionHitsOnList();
    const rects = (await screen.findAllByRole("option")).map((option) => option.getBoundingClientRect());

    await scrollTriggerOut(box, list);
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await noOptionHit(list, rects);

    box.scrollLeft = 0;
    await waitFor(() => expect(list).toBeVisible());
    await expect(screen.getByRole("listbox")).toBe(list);
    await waitFor(() =>
      expect(Math.abs(list.getBoundingClientRect().top - trigger.getBoundingClientRect().bottom)).toBeLessThan(12),
    );
    await optionHitsOnList();
  },
};

/**
 * The box scrolled sideways by any amount with the list open: the list moves with its trigger, every time, and stays
 * on screen (`expectListAtTrigger`).
 */
export const FollowsTriggerInScrollBox: Story = {
  args: { value: "half-open", options: iconOptions },
  decorators: [scrollableRow],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const box = canvas.getByTestId("box");
    const trigger = canvas.getByRole("button", { name: /State/ });
    await userEvent.click(trigger);
    const list = await screen.findByRole("listbox");
    await expectListAtTrigger(list, trigger);
    for (const offset of [24, 80, 40, 120, 0]) {
      box.scrollLeft = offset;
      await waitFor(() => expect(box.scrollLeft).toBe(offset));
      await expectListAtTrigger(list, trigger);
    }
    await optionHitsOnList();
  },
};

/** The same in a box that scrolls vertically: the list stays under its trigger. */
export const FollowsTriggerInVerticalScrollBox: Story = {
  args: { value: "half-open", options: iconOptions },
  decorators: [
    (Story) => (
      <div data-testid="box" className="h-40 w-64 overflow-y-auto rounded-sm border border-dashed border-gray-400 p-2">
        <p className="h-24 text-sm text-gray-500">Scroll down: the state picker moves up.</p>
        <Story />
        <div className="h-64" />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const box = canvas.getByTestId("box");
    const trigger = canvas.getByRole("button", { name: /State/ });
    await userEvent.click(trigger);
    const list = await screen.findByRole("listbox");
    await expectListAtTrigger(list, trigger);
    for (const offset of [16, 48, 8, 0]) {
      box.scrollTop = offset;
      await waitFor(() => expect(box.scrollTop).toBe(offset));
      await expectListAtTrigger(list, trigger);
    }
    await optionHitsOnList();
  },
};

/** A trigger 40% visible at the edge of its scroll box opens its list, which stays open. */
export const OpensOnPartlyVisibleTriggerInBox: Story = {
  args: { value: "half-open", options: iconOptions },
  decorators: [scrollableRow],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const box = canvas.getByTestId("box");
    const trigger = canvas.getByRole("button", { name: /State/ });
    const { right, width } = trigger.getBoundingClientRect();
    box.scrollLeft = right - (box.getBoundingClientRect().left + box.clientLeft) - 0.4 * width;
    await waitFor(() => {
      const shown = box.getBoundingClientRect().left + box.clientLeft;
      expect(trigger.getBoundingClientRect().right - shown).toBeCloseTo(0.4 * width, 0);
    });

    await userEvent.click(trigger);
    const list = await screen.findByRole("listbox");
    await settle();
    await expect(list).toBeVisible();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await optionHitsOnList();
  },
};

/** A trigger 40% visible at the bottom of the screen opens its list (above it), which stays open. */
export const OpensOnPartlyVisibleTriggerBelowViewport: Story = {
  args: { value: "half-open", options: iconOptions, label: "", "aria-label": "State" },
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <div data-testid="anchor" className="fixed left-2 w-64">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole("button", { name: /State/ });
    const { height } = trigger.getBoundingClientRect();
    canvas.getByTestId("anchor").style.top = `${window.innerHeight - 0.4 * height}px`;
    await waitFor(() => expect(window.innerHeight - trigger.getBoundingClientRect().top).toBeCloseTo(0.4 * height, 0));

    await userEvent.click(trigger);
    const list = await screen.findByRole("listbox");
    await settle();
    await expect(list).toBeVisible();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await optionHitsOnList();
  },
};

/**
 * A keyboard user's trigger scrolling out of view: focus stays in the hidden list, never on `body` (WCAG 2.4.3), and
 * nothing scrolls the trigger back. Back in view, the list shows with focus still in it and picks by keyboard.
 */
export const ScrollOutKeepsFocusInList: Story = {
  args: { value: "half-open", options: iconOptions },
  decorators: [scrollableRow],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const box = canvas.getByTestId("box");
    const trigger = canvas.getByRole("button", { name: /State/ });
    await userEvent.tab();
    await expect(trigger).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    const list = await screen.findByRole("listbox");
    await waitFor(() => expect(list.contains(document.activeElement)).toBe(true));

    await scrollTriggerOut(box, list);
    await settle();
    await expect(list.contains(document.activeElement)).toBe(true);
    await expect(box.scrollLeft).toBe(box.scrollWidth - box.clientWidth);

    box.scrollLeft = 0;
    await waitFor(() => expect(list).toBeVisible());
    await expect(list.contains(document.activeElement)).toBe(true);
    await userEvent.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    await expect(trigger).toHaveTextContent("Open");
    await expect(trigger).toHaveFocus();
  },
};

/** Escape closes a hidden list as a shown one; opened again with its trigger in view, the list shows whole. */
export const EscapeClosesHiddenList: Story = {
  args: { value: "half-open", options: iconOptions },
  decorators: [scrollableRow],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const box = canvas.getByTestId("box");
    const trigger = canvas.getByRole("button", { name: /State/ });
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    const list = await screen.findByRole("listbox");
    await waitFor(() => expect(list.contains(document.activeElement)).toBe(true));
    await scrollTriggerOut(box, list);

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toHaveFocus();

    box.scrollLeft = 0;
    await userEvent.click(trigger);
    await expect(await screen.findByRole("listbox")).toBeVisible();
    await optionHitsOnList();
  },
};

/** A list hiding on scroll-out while focus is elsewhere (moved away by a pointer user) leaves focus where it is. */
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
    const list = await screen.findByRole("listbox");
    const notes = canvas.getByRole("textbox", { name: "Notes" });
    notes.focus();
    await expect(screen.getByRole("listbox")).toBe(list);

    await scrollTriggerOut(box, list);
    await settle();
    await expect(notes).toHaveFocus();
    box.scrollLeft = 0;
    await waitFor(() => expect(list).toBeVisible());
    await expect(notes).toHaveFocus();
  },
};

/** Hiding and showing the list remounts nothing: a `ref` passed to the container is attached once, ids stay. */
export const RefAttachedOnceAcrossScrolls: Story = {
  args: { value: "half-open", options: iconOptions },
  decorators: [scrollableRow],
  render: function Render(args) {
    const [value, setValue] = useState(args.value);
    const [calls] = useState<string[]>([]);
    return (
      <Select
        {...args}
        value={value}
        onChange={setValue}
        data-testid="select"
        data-ref-calls=""
        ref={(node: HTMLDivElement | null) => {
          calls.push(node ? "attach" : "detach");
          const target = node ?? document.querySelector<HTMLElement>('[data-testid="select"]');
          target?.setAttribute("data-ref-calls", calls.join(" "));
        }}
      />
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const box = canvas.getByTestId("box");
    const container = canvas.getByTestId("select");
    const trigger = canvas.getByRole("button", { name: /State/ });
    const id = trigger.id;
    await userEvent.click(trigger);
    const list = await screen.findByRole("listbox");

    for (let round = 0; round < 2; round++) {
      await scrollTriggerOut(box, list);
      box.scrollLeft = 0;
      await waitFor(() => expect(list).toBeVisible());
    }
    await expect(canvas.getByTestId("select")).toBe(container);
    await expect(container).toHaveAttribute("data-ref-calls", "attach");
    await expect(canvas.getByRole("button", { name: /State/ })).toBe(trigger);
    await expect(trigger.id).toBe(id);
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
    for (const offset of [40, 12, 64]) {
      window.scrollTo(0, offset);
      await waitFor(() => expect(window.scrollY).toBe(offset));
      await expectListAtTrigger(list, trigger);
    }
    await expect(screen.getByRole("listbox")).toBe(list);
    await optionHitsOnList();
    window.scrollTo(0, 0);
  },
};

/**
 * The window resized with the list open (the frame the story runs in, narrowed then restored): the trigger, held at
 * the right edge, moves and the list follows it.
 */
export const FollowsTriggerOnWindowResize: Story = {
  args: { value: "half-open", options: iconOptions },
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <div className="fixed top-16 right-8 w-64">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const frame = window.frameElement as HTMLElement | null;
    const trigger = within(canvasElement).getByRole("button", { name: /State/ });
    await userEvent.click(trigger);
    const list = await screen.findByRole("listbox");
    await expectListAtTrigger(list, trigger);
    if (!frame) return;
    const width = frame.style.width;
    const before = trigger.getBoundingClientRect().left;
    try {
      frame.style.width = `${window.innerWidth - 200}px`;
      await waitFor(() => expect(trigger.getBoundingClientRect().left).toBeLessThan(before - 50));
      await expectListAtTrigger(list, trigger);
    } finally {
      frame.style.width = width;
    }
    await waitFor(() => expect(trigger.getBoundingClientRect().left).toBeCloseTo(before, 0));
    await expectListAtTrigger(list, trigger);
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

/**
 * A transform on the overlay's root, the list's portal target, makes it the containing block of the `fixed` list:
 * placed in viewport coordinates, the list would land off its trigger (16 px right and 24 px low for a translation;
 * scaled, its offsets shrink with the root, up to 125 px off at half size). It sits at its trigger from the first
 * frame it paints in, at least as wide as the trigger, and writes nothing once settled. `fixed inset-0` gives the root
 * a size: without it, the root is 0 px tall and clips the whole overlay.
 */
const inTransformedOverlay = (Overlay: typeof Dialog | typeof Drawer, transform: string): Story => ({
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
        <Overlay
          isOpen={isOpen}
          onClose={() => setIsOpen(false)}
          title="Transformed"
          className={`fixed inset-0 ${transform}`}
        >
          <Select {...args} value={value} onChange={setValue} />
        </Overlay>
      </>
    );
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Open" }));
    const dialog = await screen.findByRole("dialog");
    const trigger = within(dialog).getByRole("button", { name: /State/ });
    await waitFor(() => expect(trigger.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth));
    await settle();
    const frames = listFrames(6);
    await userEvent.click(trigger);
    const painted = await frames;
    const list = await screen.findByRole("listbox");
    await expectListAtTrigger(list, trigger);
    const at = list.getBoundingClientRect();
    for (const frame of painted) {
      await expect(Math.abs(frame.left - at.left)).toBeLessThanOrEqual(1);
      await expect(Math.abs(frame.top - at.top)).toBeLessThanOrEqual(1);
    }
    await expect(at.width).toBeGreaterThanOrEqual(trigger.getBoundingClientRect().width - 1);
    await optionHitsOnList();
    await expectIdleFramesWriteNothing(list);
  },
});

export const InsideTransformedDialog: Story = inTransformedOverlay(Dialog, "translate-x-4 translate-y-6 scale-100");

export const InsideTransformedDrawer: Story = inTransformedOverlay(Drawer, "translate-x-4 translate-y-6 scale-100");

export const InsideDialogScaled95: Story = inTransformedOverlay(Dialog, "scale-95");

export const InsideDialogScaled50: Story = inTransformedOverlay(Dialog, "scale-50");

export const InsideDrawerScaled95: Story = inTransformedOverlay(Drawer, "scale-95");

export const InsideDrawerScaled50: Story = inTransformedOverlay(Drawer, "scale-50");

/** Once settled, 30 frames change nothing in the list's `style`. */
const expectIdleFramesWriteNothing = async (list: HTMLElement) => {
  await settle();
  const writes: (string | null)[] = [];
  const observer = new MutationObserver(() => writes.push(list.getAttribute("style")));
  observer.observe(list, { attributes: true, attributeFilter: ["style"] });
  for (let frame = 0; frame < 30; frame++) await new Promise((resolve) => requestAnimationFrame(resolve));
  observer.disconnect();
  await expect(writes).toEqual([]);
};

/**
 * Open and nothing moving, the list's frames write nothing to it: no style change, so no layout forced on the next
 * frame's read. The list still sits at its trigger.
 */
export const IdleFramesWriteNothing: Story = {
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole("button", { name: /State/ });
    await userEvent.click(trigger);
    const list = await screen.findByRole("listbox");
    await expectListAtTrigger(list, trigger);
    await expectIdleFramesWriteNothing(list);
    await expectListAtTrigger(list, trigger);
  },
};

/** Inside a dialog, a keyboard user's trigger scrolling out of view keeps focus in the hidden list: in the dialog. */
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

    await scrollTriggerOut(within(dialog).getByTestId("box"), list);
    await settle();
    await expect(list.contains(document.activeElement)).toBe(true);
    await expect(screen.getByRole("dialog")).toBe(dialog);
  },
};

const triggerOf = (canvasElement: HTMLElement) => within(canvasElement).getByRole("button", { name: /State/ });

/** Enter on the focused, closed trigger opens the list on the chosen option, then Escape closes it back to the trigger. */
const opensOnEnter = async (trigger: HTMLElement) => {
  await expect(trigger).toHaveFocus();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await userEvent.keyboard("{Enter}");
  const list = await screen.findByRole("listbox");
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(within(list).getByRole("option", { name: "Half-Open" })).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  await expect(trigger).toHaveFocus();
};

/** Enter opens the list when focus came by Tab. */
export const EnterOpensAfterTab: Story = {
  args: { value: "half-open" },
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await opensOnEnter(triggerOf(canvasElement));
  },
};

/** Enter opens the list again after a pick with the mouse, focus back on the trigger. */
export const EnterOpensAfterMousePick: Story = {
  args: { value: "closed" },
  play: async ({ canvasElement }) => {
    const trigger = triggerOf(canvasElement);
    await userEvent.click(trigger);
    await userEvent.click(await screen.findByRole("option", { name: "Half-Open" }));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    await opensOnEnter(trigger);
  },
};

/** Enter opens the list again after the mouse opened it and Escape closed it. */
export const EnterOpensAfterMouseOpenThenEscape: Story = {
  args: { value: "half-open" },
  play: async ({ canvasElement }) => {
    const trigger = triggerOf(canvasElement);
    await userEvent.click(trigger);
    await screen.findByRole("listbox");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    await opensOnEnter(trigger);
  },
};

/** Enter opens the list when focus came by a script. */
export const EnterOpensAfterProgrammaticFocus: Story = {
  args: { value: "half-open" },
  play: async ({ canvasElement }) => {
    const trigger = triggerOf(canvasElement);
    trigger.focus();
    await opensOnEnter(trigger);
  },
};

/** Space still opens the list after a mouse pick. */
export const SpaceOpensAfterMousePick: Story = {
  args: { value: "closed" },
  play: async ({ canvasElement }) => {
    const trigger = triggerOf(canvasElement);
    await userEvent.click(trigger);
    await userEvent.click(await screen.findByRole("option", { name: "Half-Open" }));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    await userEvent.keyboard(" ");
    await screen.findByRole("listbox");
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
  },
};

const inForm = (withSubmitButton: boolean): Story => ({
  args: { value: "half-open" },
  render: function Render(args) {
    const [value, setValue] = useState(args.value);
    const [reactSubmits, setReactSubmits] = useState(0);
    return (
      <form
        data-testid="form"
        onSubmit={(event) => {
          event.preventDefault();
          setReactSubmits((count) => count + 1);
        }}
      >
        <Select {...args} value={value} onChange={setValue} />
        {withSubmitButton ? <button type="submit">Send</button> : <input aria-label="Name" />}
        <output data-testid="react-submits">{reactSubmits}</output>
      </form>
    );
  },
  play: async ({ canvasElement }) => {
    const form = within(canvasElement).getByTestId("form");
    let nativeSubmits = 0;
    form.addEventListener("submit", () => {
      nativeSubmits += 1;
    });
    const trigger = triggerOf(canvasElement);
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    await screen.findByRole("listbox");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    await expect(trigger).toHaveFocus();
    await userEvent.click(trigger);
    await userEvent.click(await screen.findByRole("option", { name: "Open" }));
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    await opensOnEnterIn(trigger, "Open");
    await expect(nativeSubmits).toBe(0);
    await expect(within(canvasElement).getByTestId("react-submits")).toHaveTextContent("0");
  },
});

const opensOnEnterIn = async (trigger: HTMLElement, chosen: string) => {
  await userEvent.keyboard("{Enter}");
  const list = await screen.findByRole("listbox");
  await expect(within(list).getByRole("option", { name: chosen })).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  await expect(trigger).toHaveFocus();
};

/** Enter on the trigger opens the list and never submits the form, a submit button or not. */
export const EnterDoesNotSubmitFormWithSubmitButton: Story = inForm(true);

export const EnterDoesNotSubmitFormWithoutSubmitButton: Story = inForm(false);

/** Enter on the closed trigger reaches the listeners around the Select as the one real Enter, nothing else. */
export const EnterReachesListenersAsEnterOnly: Story = {
  args: { value: "half-open" },
  render: function Render(args) {
    const [value, setValue] = useState(args.value);
    const [seen, setSeen] = useState<string[]>([]);
    return (
      // biome-ignore lint/a11y/noStaticElementInteractions: records the keys that bubble up from the Select
      <div data-testid="ancestor" onKeyDown={(event) => setSeen((keys) => [...keys, event.key])}>
        {/* biome-ignore lint/a11y/noStaticElementInteractions: a consumer's element around the Select */}
        <div onKeyDown={(event) => setSeen((keys) => [...keys, `around:${event.key}`])}>
          <Select {...args} value={value} onChange={setValue} />
        </div>
        <output data-testid="seen">{seen.join(",")}</output>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const documentSeen: string[] = [];
    const record = (phase: string) => (event: Event) => {
      const { key } = event as KeyboardEvent;
      documentSeen.push(`${phase}:${key}`);
    };
    const capture = record("capture");
    const bubble = record("bubble");
    document.addEventListener("keydown", capture, true);
    document.addEventListener("keydown", bubble);
    try {
      await userEvent.click(triggerOf(canvasElement));
      await userEvent.click(await screen.findByRole("option", { name: "Open" }));
      await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
      documentSeen.length = 0;
      await userEvent.keyboard("{Enter}");
      await screen.findByRole("listbox");
      await expect(documentSeen).toEqual(["capture:Enter", "bubble:Enter"]);
      await expect(within(canvasElement).getByTestId("seen")).toHaveTextContent(/^around:Enter,Enter$/);
    } finally {
      document.removeEventListener("keydown", capture, true);
      document.removeEventListener("keydown", bubble);
    }
  },
};
