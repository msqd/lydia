/** The height of a summary chart, and the room it leaves above its plot for the title of its card. */
export const summaryChartSize = (compact: boolean) => (compact ? { height: 160, top: 48 } : { height: 240, top: 64 });
