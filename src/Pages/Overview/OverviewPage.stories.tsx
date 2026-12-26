import { DefaultLayout } from "@msqd/lydia/Components/Layouts/DefaultLayout";
import type { LinkComponentType } from "@msqd/lydia/Components/NavBar";
import type { Meta, StoryObj } from "@storybook/react-vite";
import * as echarts from "echarts/core";
import { useState } from "react";
import { expect, fn, waitFor, within } from "storybook/test";
import { OverviewPage } from "./OverviewPage";
import { sampleHistoryData } from "./Sections/HistorySection.samples";
import type { SummarySectionProps } from "./Sections/SummarySection";
import { sampleSummary } from "./Sections/SummarySection.samples";

const navigation = ["Overview", "Journal", "Explorer", "Alerts"].map((name) => ({
  name,
  href: "#",
  current: name === "Overview",
}));

// Layout wrapper for consistent page presentation
const LayoutWrapper = (Story: React.ComponentType) => (
  <DefaultLayout navBarProps={{ navigation }}>
    <Story />
  </DefaultLayout>
);

const meta = {
  title: "Pages/OverviewPage",
  component: OverviewPage,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
  },
  decorators: [LayoutWrapper],
} satisfies Meta<typeof OverviewPage>;

export default meta;
type Story = StoryObj<typeof meta>;

// The history section is controlled: the consumer owns the selected range and loads its data.
// This wrapper holds that state and feeds sample data for whichever range is selected.
const OverviewPageDemo = () => {
  const [timeRange, setTimeRange] = useState("7d");
  return (
    <OverviewPage
      summary={sampleSummary}
      history={{ timeRange, onTimeRangeChange: setTimeRange, ...sampleHistoryData(timeRange) }}
    />
  );
};

export const Default: Story = {
  args: {
    summary: sampleSummary,
    history: { timeRange: "7d", onTimeRangeChange: () => {}, ...sampleHistoryData("7d") },
  },
  render: () => <OverviewPageDemo />,
};

const allLinks = {
  performance: "/transactions",
  transactions: "/transactions",
  errors: "/transactions?status=failure",
};

// Spies on the logged action: the click shows in the Actions panel and the play function can assert it.
const onRoute = fn().mockName("route");

// Stands in for the consumer's router link: it takes over the navigation instead of the browser.
const RoutedLink: LinkComponentType = ({ href, onClick, ...props }) => (
  <a
    href={href}
    onClick={(event) => {
      event.preventDefault();
      onClick?.(event);
      onRoute(href);
    }}
    {...props}
  />
);

export const RoutedLinks: Story = {
  args: {
    summary: {
      ...sampleSummary,
      links: allLinks,
      linkComponent: RoutedLink,
      windowLabel: "24h",
    },
    history: { timeRange: "7d", onTimeRangeChange: () => {}, ...sampleHistoryData("7d") },
  },
  play: async ({ canvas, userEvent }) => {
    const links = await canvas.findAllByRole("link", { name: /details/ });
    await userEvent.click(links[2]!);
    await expect(onRoute).toHaveBeenCalledWith("/transactions?status=failure");
  },
  parameters: {
    docs: {
      description: {
        story:
          "The consumer owns the links and the window label: `links` gives each pane's target, `linkComponent` renders them through its router, `windowLabel` names the period the data covers. Without `links`, no link renders.",
      },
    },
  },
};

// One summary card: its title row, its figure and its chart.
const summaryCard = (heading: HTMLElement) => {
  const content = heading.parentElement!.parentElement!;
  const [title, figure, chart] = [...content.children] as HTMLElement[];
  return { card: content.parentElement!, title: title!, figure: figure!, chart: chart! };
};

/** The three summary cards, once their charts are drawn at `height`. */
const summaryCards = async (canvasElement: HTMLElement, height: number) => {
  // Measured in Lato: the fallback font has other widths.
  await Promise.all([document.fonts.load('400 12px "Lato"'), document.fonts.load('700 20px "Lato"')]);
  await document.fonts.ready;
  const cards = within(canvasElement)
    .getAllByRole("heading", { name: /^(Performances|Transactions|Errors)/ })
    .slice(0, 3)
    .map(summaryCard);
  await waitFor(() =>
    expect(cards.map(({ chart }) => chart.querySelector("canvas")?.getBoundingClientRect().height)).toEqual([
      height,
      height,
      height,
    ]),
  );
  return cards;
};

const hasLegend = (chart: HTMLElement) => {
  const instance = echarts.getInstanceByDom(chart.querySelector<HTMLElement>(".echarts-for-react")!)!;
  const [visualMap] = (instance.getOption() as { visualMap: Array<{ show: boolean }> }).visualMap;
  return visualMap!.show;
};

/** Stacked cards, 160px high, each figure left of its chart, every text whole and clear of the others. */
const expectStackedCards: Story["play"] = async ({ canvasElement }) => {
  const cards = await summaryCards(canvasElement, 160);
  const page = document.documentElement;
  await expect(page.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(page.clientWidth);
  const section = cards[0]!.card.parentElement!.getBoundingClientRect();

  let above = 0;
  for (const { card, title, figure, chart } of cards) {
    const frame = card.getBoundingClientRect();
    await expect(frame.height).toBe(160);
    await expect(frame.width).toBe(section.width);
    await expect(frame.top).toBeGreaterThanOrEqual(above);
    above = frame.bottom;

    const canvas = chart.querySelector("canvas")!.getBoundingClientRect();
    await expect(canvas.left).toBeGreaterThanOrEqual(frame.left);
    await expect(canvas.right).toBeLessThanOrEqual(frame.right);
    await expect(canvas.bottom).toBeLessThanOrEqual(frame.bottom);

    const figureBox = figure.firstElementChild!.getBoundingClientRect();
    await expect(figureBox.left).toBeGreaterThanOrEqual(frame.left);
    await expect(figureBox.right, "the figure is over its chart").toBeLessThanOrEqual(canvas.left);
    await expect(figureBox.bottom).toBeLessThanOrEqual(frame.bottom);
    // The plot starts 48px under the top of the chart.
    for (const part of title.children) {
      const box = part.getBoundingClientRect();
      await expect(box.right).toBeLessThanOrEqual(frame.right);
      await expect(box.bottom, "the title is over the plot").toBeLessThanOrEqual(canvas.top + 48);
      await expect(box.bottom, "the title is over the figure").toBeLessThanOrEqual(figureBox.top);
    }
    for (const text of [...title.querySelectorAll("*"), ...figure.querySelectorAll("div, span")]) {
      await expect(text.scrollWidth, `${text.textContent} is cut`).toBeLessThanOrEqual(
        Math.max(text.clientWidth, Math.ceil(text.getBoundingClientRect().width)),
      );
    }
  }
  await expect(hasLegend(cards[0]!.chart)).toBe(false);
};

const atWidth = (
  width: 320 | 390 | 768,
  summary: Partial<SummarySectionProps>,
  play: NonNullable<Story["play"]>,
): Story => ({
  args: {
    summary: { ...sampleSummary, links: allLinks, windowLabel: "24h", ...summary },
    history: { timeRange: "7d", onTimeRangeChange: () => {}, ...sampleHistoryData("7d") },
  },
  parameters: {
    viewport: { options: { [width]: { name: `${width}px`, styles: { width: `${width}px`, height: "844px" } } } },
  },
  globals: { viewport: { value: `${width}` } },
  tags: ["!autodocs"],
  play: async (context) => {
    await expect(window.innerWidth).toBe(width);
    await play(context);
  },
});

/** On a phone the summary cards stack, and the performance chart drops its legend. */
export const SummaryAt390: Story = atWidth(390, {}, expectStackedCards);

/** The narrowest screen. */
export const SummaryAt320: Story = atWidth(320, {}, expectStackedCards);

/** Figures longer than usual push their chart to the right rather than run over it. */
export const LongRatesAt320: Story = atWidth(
  320,
  {
    transactions: { ...sampleSummary.transactions, rate: 1234567.89 },
    errors: { ...sampleSummary.errors, rate: 98765.4321, period: "min" },
  },
  expectStackedCards,
);

/** No data points yet: the titles, links, figures and empty axes still fit. */
export const NoSummaryDataAt320: Story = atWidth(
  320,
  {
    performance: { mean: 0, data: [] },
    transactions: { rate: 0, period: "h", data: [] },
    errors: { rate: 0, period: "h", data: [] },
  },
  expectStackedCards,
);

/** From 768px the three cards stay side by side, 240px high, with the legend. */
export const SummaryAt768: Story = atWidth(768, {}, async ({ canvasElement }) => {
  const cards = await summaryCards(canvasElement, 240);
  const frames = cards.map(({ card }) => card.getBoundingClientRect());

  await expect(frames.map(({ height }) => height)).toEqual([240, 240, 240]);
  await expect(new Set(frames.map(({ top }) => top)).size).toBe(1);
  for (const { card, chart } of cards) {
    await expect(chart.getBoundingClientRect().left).toBe(card.getBoundingClientRect().left);
    await expect(chart.getBoundingClientRect().width).toBe(card.getBoundingClientRect().width);
  }
  await expect(hasLegend(cards[0]!.chart)).toBe(true);
});
