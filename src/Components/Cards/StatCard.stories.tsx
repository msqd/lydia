import type { Meta, StoryObj } from "@storybook/react-vite";
import { StatCard } from "./StatCard";

const meta: Meta<typeof StatCard> = {
  title: "Components/Cards/StatCard",
  component: StatCard,
  tags: ["autodocs"],
  parameters: {
    layout: "centered",
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    title: "Total Users",
    value: "1,234",
    unit: "users",
  },
};

export const WithTrendUp: Story = {
  args: {
    title: "Active Users",
    value: "567",
    trend: { value: 10, direction: "up", label: "vs last month" },
  },
};

export const WithTrendDown: Story = {
  args: {
    title: "Inactive Users",
    value: "89",
    trend: { value: 5, direction: "down", label: "vs last month" },
  },
};

export const WithIcon: Story = {
  args: {
    title: "Conversion Rate",
    value: "25",
    unit: "%",
    icon: <span>🚀</span>,
  },
};

export const WithAside: Story = {
  args: {
    title: "Stored items",
    value: "1,234",
    aside: <span className="text-xs text-gray-500">7 minutes ago</span>,
  },
};

export const WithIconAndAside: Story = {
  args: {
    ...WithAside.args,
    icon: <span>🚀</span>,
  },
};
