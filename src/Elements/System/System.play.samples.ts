import { expect } from "storybook/test";

/** Play-function check for the narrow-frame stories: the frame (the story's first element) must not overflow. */
export function expectNoSidewaysScroll(canvasElement: HTMLElement) {
  const frame = canvasElement.firstElementChild as HTMLElement;
  expect(frame.scrollWidth).toBeLessThanOrEqual(frame.clientWidth);
}
