import { expect, waitFor } from "storybook/test";

/** The gap `Select` leaves between its trigger and its list, and the least space it keeps from the screen's edges. */
const gap = 4;
const padding = 8;

/**
 * Waits until the open list sits at its trigger, within 1 px, and inside the screen sideways (`padding` from its
 * edges): its start edge on the trigger's when that fits (the left edge, the right one when the trigger reads right to
 * left), else its other edge on the trigger's when that fits, else pinned on screen as near the trigger's start edge as
 * it can, over the trigger; its top `gap` under the trigger, or its bottom `gap` above it when flipped.
 */
export const expectListAtTrigger = async (list: HTMLElement, trigger: HTMLElement) => {
  await waitFor(() => {
    const at = list.getBoundingClientRect();
    const by = trigger.getBoundingClientRect();
    const right = document.documentElement.clientWidth - padding;
    const fits = (left: number) => left >= padding && left + at.width <= right;
    const rtl = getComputedStyle(trigger).direction === "rtl";
    const start = rtl ? by.right - at.width : by.left;
    const end = rtl ? by.left : by.right - at.width;
    expect(at.left).toBeGreaterThanOrEqual(padding - 1);
    expect(at.right).toBeLessThanOrEqual(right + 1);
    if (fits(start)) expect(Math.abs(at.left - start)).toBeLessThanOrEqual(1);
    else if (fits(end)) expect(Math.abs(at.left - end)).toBeLessThanOrEqual(1);
    else {
      // Pinned as close to the trigger's start edge as the screen allows, so over the trigger while any of it shows.
      expect(Math.abs(at.left - Math.max(padding, Math.min(start, right - at.width)))).toBeLessThanOrEqual(1);
      if (by.left < right && by.right > padding) {
        expect(at.left).toBeLessThan(by.right);
        expect(at.right).toBeGreaterThan(by.left);
      }
    }
    expect(Math.min(Math.abs(at.top - (by.bottom + gap)), Math.abs(at.bottom - (by.top - gap)))).toBeLessThanOrEqual(1);
  });
};
