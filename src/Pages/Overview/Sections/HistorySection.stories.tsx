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

const twenty = sampleAggregate(sampleEndpointsByHealth);
const twentyEndpoints = Array.from({ length: 20 }, (_, index) => {
  const { data } = sampleEndpointHealth(`endpoint-${index + 1}`, { count: 1000, errorRate: 1, tpdex: 90 });
  const transactions = Array.from({ length: 24 }, (_, hour) => ({
    datetime: new Date(Date.UTC(2026, 11, 1, hour)).toISOString(),
    count: 100 + ((index * 37 + hour * 53) % 200),
    errors: hour % 9,
    cached: (index + hour) % 30,
  }));
  return { name: `endpoint-${index + 1}`, data: { ...data, timeRange: "24h", transactions } };
});

/** The column of each chart, which stays while the place in it gives way to the chart. */
const columns = (canvasElement: HTMLElement) =>
  [...canvasElement.querySelectorAll<HTMLElement>(".grow.min-w-0")].map((column) => ({
    /** The waiting place, then the chart. */
    place: () => column.firstElementChild as HTMLElement,
    drawn: () => column.querySelector("canvas") !== null,
  }));

const frames = async (count = 5) => {
  for (let frame = 0; frame < count; frame++) await new Promise((resolve) => requestAnimationFrame(resolve));
};

const box = (element: Element) => {
  const { width, height } = element.getBoundingClientRect();
  return [width, height];
};

const desktop: Partial<Story> = {
  parameters: {
    viewport: { options: { desktop: { name: "1280px", styles: { width: "1280px", height: "800px" } } } },
  },
  globals: { viewport: { value: "desktop" } },
  tags: ["!autodocs"],
};

/**
 * A chart mounts when it comes within one screen of the visible part, holds its height until then, and stays mounted.
 * Set `eagerCharts` for a page that is printed or captured whole: a chart that never mounted prints blank.
 */
export const TwentyEndpoints: Story = {
  ...desktop,
  args: { timeRange: "24h", onTimeRangeChange: () => {}, transactions: twenty, endpoints: twentyEndpoints },
  play: async ({ canvasElement }) => {
    await expect(window.innerHeight).toBe(800);
    const charts = columns(canvasElement);
    await expect(charts).toHaveLength(21);
    const [first, last] = [charts[0]!, charts[20]!];
    // Within the window's height, plus the margin of the same height.
    const near = () => charts.filter(({ place }) => place().getBoundingClientRect().top <= 2 * window.innerHeight);
    await waitFor(() => expect(charts.filter(({ drawn }) => drawn())).toEqual(near()));
    await frames();
    await expect(charts.filter(({ drawn }) => drawn())).toEqual(near());
    await expect(near().length).toBeGreaterThan(1);
    await expect(near().length).toBeLessThan(charts.length);

    const card = last.place().closest(".grid > *") as HTMLElement;
    const waiting = [box(card), box(last.place())];

    // To the end in one jump: the charts passed over stay waiting.
    last.place().scrollIntoView({ block: "end" });
    await waitFor(() => expect(last.drawn()).toBe(true));
    await frames();
    await expect(charts[10]!.drawn()).toBe(false);
    await expect(first.drawn()).toBe(true);
    await expect([box(card), box(last.place())]).toEqual(waiting);
    // A canvas with no name, role or stop of its own, so the waiting place lacks none.
    await expect(last.place().querySelectorAll("[role], [aria-label], [tabindex], a[href], button")).toHaveLength(0);
    window.scrollTo(0, 0);
  },
};

/** In a container that scrolls by itself, the margin is one height of that container. */
export const InAScrollingContainer: Story = {
  ...desktop,
  args: TwentyEndpoints.args,
  decorators: [
    (Story) => (
      // biome-ignore lint/a11y/noNoninteractiveTabindex: a region that scrolls is reached with the keyboard
      <section aria-label="History" data-testid="scroller" style={{ height: 500, overflow: "auto" }} tabIndex={0}>
        {Story()}
      </section>
    ),
  ],
  play: async ({ canvas, canvasElement }) => {
    const scroller = canvas.getByTestId("scroller");
    const charts = columns(canvasElement);
    const near = () => {
      const { bottom, height } = scroller.getBoundingClientRect();
      return charts.filter(({ place }) => place().getBoundingClientRect().top <= bottom + height);
    };
    await waitFor(() => expect(charts.filter(({ drawn }) => drawn())).toEqual(near()));
    await frames();
    await expect(charts.filter(({ drawn }) => drawn())).toEqual(near());
    // Some are below the box and already mounted: the margin reaches into it.
    const { bottom } = scroller.getBoundingClientRect();
    await expect(near().some(({ place }) => place().getBoundingClientRect().top > bottom)).toBe(true);
    await expect(near().length).toBeLessThan(charts.length);

    scroller.scrollTop = scroller.scrollHeight;
    await waitFor(() => expect(charts[20]!.drawn()).toBe(true));
    await expect(charts[10]!.drawn()).toBe(false);
  },
};

/** In a hidden parent, such as a tab that is not shown, no chart mounts until it is shown. */
export const HiddenThenShown: Story = {
  ...desktop,
  args: EndpointHealth.args,
  decorators: [
    (Story) => (
      <div data-testid="panel" style={{ display: "none" }}>
        {Story()}
      </div>
    ),
  ],
  play: async ({ canvas, canvasElement }) => {
    const charts = columns(canvasElement);
    await frames();
    await expect(charts.filter(({ drawn }) => drawn())).toHaveLength(0);

    canvas.getByTestId("panel").style.display = "";
    await waitFor(() => expect(charts.filter(({ drawn }) => drawn())).toHaveLength(5));
    for (const { place } of charts) await expect(box(place())[0]).toBeGreaterThan(0);
  },
};
