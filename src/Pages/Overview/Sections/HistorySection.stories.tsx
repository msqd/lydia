import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { HistorySection } from "./HistorySection";
import { sampleEndpointHealth, sampleEndpointsByHealth } from "./HistorySection.samples";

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
    // Deterministic, so the aggregate card is one healthy card and the play function can count states.
    transactions: sampleEndpointHealth("Transactions", { count: 5000, errorRate: 0.002, tpdex: 85 }).data,
    endpoints: sampleEndpointsByHealth,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText("Healthy")).toHaveLength(2);
    await expect(canvas.getByText("Degraded")).toBeInTheDocument();
    // The failing endpoint fails fast and holds the best TPDEX; it still reads unhealthy.
    await expect(canvas.getByText("Unhealthy")).toBeInTheDocument();
    await expect(canvas.getByText("No traffic")).toBeInTheDocument();
  },
};
