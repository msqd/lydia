import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";
import { NetworkMap } from "./NetworkMap";
import { sampleTopology } from "./NetworkMap.samples";
import { narrowFrameWidth } from "./System.samples";

const meta: Meta<typeof NetworkMap> = {
  title: "Elements/System/NetworkMap",
  component: NetworkMap,
  parameters: {
    layout: "fullscreen",
  },
  args: {
    topology: sampleTopology,
  },
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof NetworkMap>;

/** The scroll box of the map: the element that holds the horizontal scrollbar. */
const scrollBox = (canvasElement: HTMLElement) => {
  const box = canvasElement.querySelector<HTMLElement>(".network-map-scroll");
  if (!box) throw new Error("No scroll box found");
  return box;
};

/** Where the map has room for its three columns, nothing scrolls and no scrollbar shows. */
export const Default: Story = {
  args: {},
  play: async ({ canvasElement }) => {
    const box = scrollBox(canvasElement);
    await expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth);
  },
};

export const FullWidth: Story = {
  args: {},
  parameters: {
    layout: "fullscreen",
  },
};

export const Constrained: Story = {
  args: {},
  decorators: [
    (Story) => (
      <div style={{ maxWidth: "800px", margin: "20px auto" }}>
        <Story />
      </div>
    ),
  ],
  parameters: {
    layout: "centered",
  },
};

/** At a phone width the map scrolls sideways inside its box, and a visible scrollbar says so. */
export const Narrow: Story = {
  args: {},
  decorators: [(Story) => <div style={{ width: narrowFrameWidth }}>{Story()}</div>],
  play: async ({ canvasElement }) => {
    const box = scrollBox(canvasElement);
    const frame = canvasElement.firstElementChild as HTMLElement;
    await expect(box.scrollWidth).toBeGreaterThan(box.clientWidth);
    // The scrollbar is the page's own (not an overlay one that fades) and it is sized.
    await expect(getComputedStyle(box, "::-webkit-scrollbar").height).toBe("8px");
    // The page does not scroll sideways.
    await expect(frame.scrollWidth).toBeLessThanOrEqual(frame.clientWidth);
    // The first column starts at the card's content edge, no margin of its own.
    const card = box.parentElement as HTMLElement;
    const heading = within(box).getByText("Entrypoints");
    const gap = heading.getBoundingClientRect().left - card.getBoundingClientRect().left;
    await expect(gap).toBeLessThanOrEqual(16);
    // Every node stays reachable by scrolling.
    box.scrollLeft = box.scrollWidth;
    await expect(within(box).getByText("Endpoints")).toBeInTheDocument();
  },
};

const viewports = {
  options: {
    phone: { name: "Phone, 390 px", styles: { width: "390px", height: "844px" } },
    desktop: { name: "Desktop, 1280 px", styles: { width: "1280px", height: "800px" } },
  },
};

/** The state list opens whole, outside the map's scroll box, whatever the width. */
const picksWithinTheScrollBox: Story["play"] = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  const trigger = canvas.getAllByRole("button", { name: /Circuit breaker state/ })[0];
  trigger.scrollIntoView({ block: "center", inline: "center" });
  await userEvent.click(trigger);
  const list = await screen.findByRole("listbox");
  const box = scrollBox(canvasElement);
  await expect(box).not.toContainElement(list);
  // No band under the map: the box is as tall as the map inside it.
  const map = box.firstElementChild as HTMLElement;
  await expect(box.getBoundingClientRect().height - map.getBoundingClientRect().height).toBeLessThan(24);
  await waitFor(() => {
    const rect = list.getBoundingClientRect();
    expect(rect.height).toBeGreaterThan(0);
    expect(rect.left).toBeGreaterThanOrEqual(0);
    expect(rect.right).toBeLessThanOrEqual(window.innerWidth);
    expect(rect.bottom).toBeLessThanOrEqual(window.innerHeight);
  });
  for (const option of await screen.findAllByRole("option")) {
    const rect = option.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    await expect(option.contains(hit)).toBe(true);
  }
};

export const PickerOpenPhone: Story = {
  parameters: { viewport: viewports },
  globals: { viewport: { value: "phone" } },
  play: picksWithinTheScrollBox,
};

export const PickerOpenDesktop: Story = {
  parameters: { viewport: viewports },
  globals: { viewport: { value: "desktop" } },
  play: picksWithinTheScrollBox,
};

/** Scrolling the map sideways until the trigger leaves the box closes the list: no option keeps the hit. */
export const PickerClosesWhenScrolledOutPhone: Story = {
  parameters: { viewport: viewports },
  globals: { viewport: { value: "phone" } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const box = scrollBox(canvasElement);
    const trigger = canvas.getAllByRole("button", { name: /Circuit breaker state/ })[0];
    trigger.scrollIntoView({ block: "center", inline: "center" });
    await userEvent.click(trigger);
    await screen.findByRole("listbox");
    const rects = (await screen.findAllByRole("option")).map((option) => option.getBoundingClientRect());

    // Scroll the trigger out of the box without any pointer event, as a keyboard or a trackpad does.
    box.scrollLeft = 0;
    await waitFor(() =>
      expect(trigger.getBoundingClientRect().left).toBeGreaterThanOrEqual(box.getBoundingClientRect().right),
    );
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    for (const rect of rects) {
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      await expect(hit?.closest('[role="option"]') ?? null).toBeNull();
    }
  },
};
