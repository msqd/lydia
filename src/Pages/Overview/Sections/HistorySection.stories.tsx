import {
  sampleAggregate,
  sampleEndpointHealth,
  sampleEndpointsByHealth,
} from "@msqd/lydia/Elements/Charts/TransactionsHistoryView.samples";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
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
