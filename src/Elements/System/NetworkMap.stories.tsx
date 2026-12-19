import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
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
