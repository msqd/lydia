/** Whether the tab list shows: below 640 px (`sm`) a select replaces it, and `getByRole("tab")` finds nothing. */
export const isTabListShown = (): boolean => window.matchMedia("(min-width: 40rem)").matches;
