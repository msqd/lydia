import { expect, waitFor } from "storybook/test";

/** The gap `Select` leaves between its trigger and its list. */
const gap = 4;

/**
 * Waits until the open list sits at its trigger, within 1 px: its left edge on the trigger's, its top `gap` under the
 * trigger, or its bottom `gap` above it when flipped.
 */
export const expectListAtTrigger = async (list: HTMLElement, trigger: HTMLElement) => {
  await waitFor(() => {
    const at = list.getBoundingClientRect();
    const by = trigger.getBoundingClientRect();
    expect(Math.abs(at.left - by.left)).toBeLessThanOrEqual(1);
    expect(Math.min(Math.abs(at.top - (by.bottom + gap)), Math.abs(at.bottom - (by.top - gap)))).toBeLessThanOrEqual(1);
  });
};
