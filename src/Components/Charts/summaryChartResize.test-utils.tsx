import type { Decorator } from "@storybook/react-vite";
import { expect, waitFor, within } from "storybook/test";

/** The chart in a box as high as its Overview card, whose width the play changes. */
export const inSummaryCard: Decorator = (Story) => (
  <div data-testid="card" className="h-60 overflow-hidden" style={{ width: 600 }}>
    <Story />
  </div>
);

/** Play of a summary chart story: after each resize of the card, the 240 px chart is still whole inside it. */
export async function expectHeightKept({ canvasElement }: { canvasElement: HTMLElement }) {
  const card = within(canvasElement).getByTestId("card");
  // The canvas holds the axis and the legend.
  const canvas = () => card.querySelector("canvas")?.getBoundingClientRect();

  await waitFor(() => expect(canvas()?.width).toBe(600));
  // Past the first observation of the card, which is not a resize.
  await new Promise((resolve) => setTimeout(resolve, 200));

  for (const width of [500, 400]) {
    card.style.width = `${width}px`;
    await waitFor(() => expect(canvas()?.width).toBe(width));
    await expect(canvas()?.height).toBe(240);
  }
}
