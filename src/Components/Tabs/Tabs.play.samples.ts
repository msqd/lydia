import { userEvent } from "storybook/test";

/** Whether the tab list shows: below 640 px (`sm`) a select replaces it, and `getByRole("tab")` finds nothing. */
export const isTabListShown = (): boolean => window.matchMedia("(min-width: 40rem)").matches;

/**
 * Presses Tab on the keyboard of the test browser, which `userEvent` of `storybook/test` only simulates. Outside the
 * story tests, where `vitest/browser` cannot be imported, the simulated press stands in.
 */
export const pressTab = async (): Promise<void> => {
  const keyboard = await import("vitest/browser").then(
    (browser) => browser.userEvent,
    () => userEvent,
  );
  await keyboard.tab();
};
