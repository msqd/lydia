import {
  sampleAggregate,
  sampleEndpointHealth,
  sampleEndpointsByHealth,
} from "@msqd/lydia/Elements/Charts/TransactionsHistoryView.samples";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor, within } from "storybook/test";
import { HistorySection } from "./HistorySection";

const meta = {
  title: "Pages/OverviewPage/HistorySection",
  component: HistorySection,
  tags: ["autodocs"],
  parameters: { layout: "padded" },
} satisfies Meta<typeof HistorySection>;

export default meta;
type Story = StoryObj<typeof meta>;

/** One endpoint card per health state: healthy, degraded, unhealthy, no traffic. */
export const EndpointHealth: Story = {
  args: {
    timeRange: "7d",
    onTimeRangeChange: () => {},
    // Adds up from the endpoints below: 3000 requests, 1050 errors, so the aggregate card reads unhealthy too.
    transactions: sampleAggregate(sampleEndpointsByHealth),
    endpoints: sampleEndpointsByHealth,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Healthy")).toHaveLength(1);
    await expect(canvas.getByText("Degraded")).toBeInTheDocument();
    // The failing endpoint fails fast and holds the best TPDEX; it still reads unhealthy, like the aggregate.
    await expect(canvas.getAllByText("Unhealthy")).toHaveLength(2);
    await expect(canvas.getByText("No traffic")).toBeInTheDocument();
  },
};

const longName = "payments_reconciliation_eu_west_1_primary_replica_endpoint_with_a_very_long_unbroken_name";
const longNameEndpoint = sampleEndpointHealth(longName, { count: 1000, errorRate: 1, tpdex: 100 });

/** At 390 CSS pixels a long unbroken name wraps inside its card, and the health badge stays in view. */
export const ALongEndpointNameOnANarrowScreen: Story = {
  args: {
    timeRange: "7d",
    onTimeRangeChange: () => {},
    transactions: sampleAggregate([longNameEndpoint]),
    endpoints: [longNameEndpoint],
  },
  parameters: {
    layout: "fullscreen",
    viewport: { options: { phone: { name: "Phone", styles: { width: "390px", height: "844px" } } } },
  },
  globals: { viewport: { value: "phone" } },
  tags: ["!autodocs"],
  // The padding the "padded" layout gives a screen: the test runner ignores `layout`.
  decorators: [
    (Story) => (
      <div data-testid="narrow-frame" style={{ padding: 16 }}>
        {Story()}
      </div>
    ),
  ],
  play: async ({ canvas }) => {
    const frame = canvas.getByTestId("narrow-frame").getBoundingClientRect();
    const title = canvas.getByRole("heading", { name: longName });
    const badge = within(title.parentElement as HTMLElement).getByText("Unhealthy");

    await expect(window.innerWidth).toBe(390);
    const page = document.documentElement;
    await expect(page.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(page.clientWidth);
    await expect(title.getBoundingClientRect().right).toBeLessThanOrEqual(badge.getBoundingClientRect().left);
    await expect(badge.getBoundingClientRect().right).toBeLessThanOrEqual(frame.right);
  },
};

const slowEndpoint = sampleEndpointHealth("batch-api", { count: 1000, errorRate: 1, tpdex: 1 });
const longValuesEndpoints = [
  // Three hours and every request failing: the widest duration and error rate a card is likely to print.
  { ...slowEndpoint, data: { ...slowEndpoint.data, meanDuration: (3 * 60 + 59) * 60_000 } },
  sampleEndpointHealth("staging-api", { count: 0, errorRate: 0, tpdex: 0 }),
];

/** Every card shows each label above its value, on one line, centred under the speed grade when there is one. */
const expectFiguresLaidOut: Story["play"] = async ({ canvasElement }) => {
  // Measured in Lato: the wider fallback font wraps "Mean duration". `ready` alone can resolve before a face has
  // been requested, so the labels' and the values' are asked for first.
  await Promise.all([document.fonts.load('400 12px "Lato"'), document.fonts.load('700 14px "Lato"')]);
  await document.fonts.ready;

  const page = document.documentElement;
  await expect(page.scrollWidth, "the page scrolls sideways").toBeLessThanOrEqual(page.clientWidth);

  const lists = canvasElement.querySelectorAll("dl");
  await expect(lists).toHaveLength(3);
  for (const list of lists) {
    const column = list.parentElement as HTMLElement;
    const duration = list.children[0]!.getBoundingClientRect();
    const errors = list.children[1]!.getBoundingClientRect();
    // The pairs, not the list: a list stretched across its column would pass with the figures to one side.
    const box = new DOMRect(duration.left, duration.top, errors.right - duration.left, duration.height);
    const frame = column.getBoundingClientRect();
    const centre = (rect: DOMRect) => rect.left + rect.width / 2;
    await expect(box.left, "the figures overflow their column").toBeGreaterThanOrEqual(frame.left - 0.5);
    await expect(box.right, "the figures overflow their column").toBeLessThanOrEqual(frame.right + 0.5);
    await expect(Math.abs(centre(box) - centre(frame)), "the figures are off centre").toBeLessThanOrEqual(1);
    const grade = within(column).queryByRole("img", { name: /TPDEX/ });
    if (grade) {
      await expect(Math.abs(centre(box) - centre(grade.getBoundingClientRect()))).toBeLessThanOrEqual(1);
    }

    await expect(duration.top, "the pairs are not side by side").toBe(errors.top);
    await expect(duration.right).toBeLessThan(errors.left);

    for (const pair of list.children) {
      const label = pair.children[0]!;
      const value = pair.children[1]!;
      await expect(label.getBoundingClientRect().bottom).toBeLessThanOrEqual(value.getBoundingClientRect().top + 0.5);
      for (const text of [label, value]) {
        const lineHeight = Number.parseFloat(getComputedStyle(text).lineHeight);
        await expect(text.getBoundingClientRect().height, `${text.textContent} wraps`).toBeLessThan(lineHeight * 1.5);
      }
      await expect(label).toHaveClass("text-gray-600");
      await expect(getComputedStyle(label).fontSize).toBe("12px");
      await expect(getComputedStyle(value).fontSize).toBe("14px");
      await expect(getComputedStyle(value).fontWeight).toBe("700");
    }
  }
};

const atWidth = (width: 390 | 1280): Story => ({
  args: {
    timeRange: "7d",
    onTimeRangeChange: () => {},
    transactions: sampleAggregate(longValuesEndpoints),
    endpoints: longValuesEndpoints,
  },
  parameters: {
    viewport: { options: { [width]: { name: `${width}px`, styles: { width: `${width}px`, height: "844px" } } } },
  },
  globals: { viewport: { value: `${width}` } },
  tags: ["!autodocs"],
  play: async (context) => {
    await expect(window.innerWidth).toBe(width);
    await expectFiguresLaidOut(context);
  },
});

/** A duration of hours and a 100.0% error rate next to an endpoint with no traffic, on a phone. */
export const LongValuesOnANarrowScreen: Story = atWidth(390);

/** The same cards on a desktop. */
export const LongValuesOnAWideScreen: Story = atWidth(1280);

const utcDayEndpoint = sampleEndpointHealth("billing-api", { count: 1000, errorRate: 0, tpdex: 90 });
const utcDayData = {
  ...utcDayEndpoint.data,
  transactions: Array.from({ length: 7 }, (_, day) => ({
    datetime: new Date(Date.UTC(2026, 11, 1 + day)).toISOString(),
    count: 100 + day * 20,
    errors: 0,
    cached: 0,
  })),
};

/** Day buckets starting at midnight UTC: `utcDays` keeps December 1 to 7 on the axis, whatever the viewer's zone. */
export const UtcDayBuckets: Story = {
  args: {
    timeRange: "7d",
    onTimeRangeChange: () => {},
    transactions: utcDayData,
    endpoints: [{ ...utcDayEndpoint, data: utcDayData }],
    utcDays: true,
  },
};

/** The section narrows, as with a window or a side panel, and every chart narrows with its card. */
export const ResizedSection: Story = {
  args: EndpointHealth.args,
  parameters: {
    viewport: { options: { desktop: { name: "1280px", styles: { width: "1280px", height: "844px" } } } },
  },
  globals: { viewport: { value: "desktop" } },
  tags: ["!autodocs"],
  decorators: [
    (Story) => (
      <div data-testid="section" style={{ width: 1200 }}>
        {Story()}
      </div>
    ),
  ],
  play: async ({ canvas }) => {
    const section = canvas.getByTestId("section");
    // Per chart, how far its canvas is from filling the box its card leaves it.
    const gaps = () =>
      [...section.querySelectorAll(".echarts-for-react")].map((chart) => {
        const box = chart.closest(".grow") as HTMLElement;
        const row = box.parentElement as HTMLElement;
        const canvasRight = chart.querySelector("canvas")?.getBoundingClientRect().right ?? 0;
        return Math.round(Math.abs(row.getBoundingClientRect().right - canvasRight));
      });
    const filled = async () => {
      await waitFor(() => {
        expect(gaps()).not.toHaveLength(0);
        expect(Math.max(...gaps())).toBeLessThanOrEqual(1);
      });
    };

    for (const width of [1200, 1000, 800]) {
      section.style.width = `${width}px`;
      await filled();
    }
  },
};
