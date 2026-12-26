import { endpointsOf } from "@msqd/lydia/Models/Transactions/endpoints";
import { manyTransactions } from "@msqd/lydia/Models/Transactions/manyTransactions.samples";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";
import { type Selection, TransactionsExplorerSidebar } from "./TransactionsExplorerSidebar";

const meta: Meta<typeof TransactionsExplorerSidebar> = {
  title: "Elements/Transactions/TransactionsExplorerSidebar",
  component: TransactionsExplorerSidebar,
  decorators: [
    (Story) => (
      <div style={{ minWidth: "320px", width: "320px" }}>
        <Story />
      </div>
    ),
  ],
  parameters: {
    layout: "centered",
    docs: {
      description: {
        component:
          "**TransactionsExplorerSidebar** provides a hierarchical tree view of API endpoints extracted from transaction data. Features include:\n\n- **Automatic Tree Building**: Constructs API hierarchy from transaction URLs\n- **Visual Transaction Counts**: Shows transaction counts for each API and endpoint\n- **Interactive Navigation**: Expand/collapse folders and select endpoints\n- **Clean Design**: Matches the ExplorerPage aesthetic with consistent styling\n- **Icon Differentiation**: Different icons for APIs, folders, and endpoints",
      },
    },
  },
  tags: ["autodocs"],
  argTypes: {
    endpoints: {
      description: "How many transactions each API holds at each path, which the tree sums up the levels",
    },
    selected: {
      control: "object",
      description: "Currently selected node, as reported by `onSelect`",
    },
    expandedNodes: {
      description: "Expanded node ids. Leave it out and the sidebar keeps its own.",
    },
    title: {
      control: "text",
      description: "Custom title for the sidebar header",
    },
    onSelect: {
      description: "Callback when a tree node is selected",
    },
    onToggleExpand: {
      description: "Callback when a tree node is expanded/collapsed",
    },
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

const sampleTransactions = manyTransactions(40);

export const Default: Story = {
  args: {
    endpoints: endpointsOf(sampleTransactions),
    onSelect: fn(),
    onToggleExpand: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const toggle = canvas.getAllByRole("button")[0]!;
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
  },
  parameters: {
    docs: {
      description: {
        story:
          "Default TransactionsExplorerSidebar with a rich dataset of multiple APIs and endpoints. The tree automatically builds from the transaction data, showing API names at the top level with nested endpoints.",
      },
    },
  },
};

export const WithSelection: Story = {
  args: {
    endpoints: endpointsOf(sampleTransactions),
    selected: { type: "api", apiName: "users-api", segments: [] },
    expandedNodes: new Set(["users-api"]),
    onSelect: fn(),
    onToggleExpand: fn(),
  },
  parameters: {
    docs: {
      description: {
        story:
          "Shows the sidebar with a selected API and expanded tree structure. The selected node is highlighted in the info colour.",
      },
    },
  },
};

export const WithDeepNesting: Story = {
  args: {
    endpoints: endpointsOf([
      {
        id: "tx001",
        url: "/api/v1/resources/users/profiles/settings/privacy",
        httpRequestMethod: "GET",
        status: "Successful",
        httpResponseStatusCode: 200,
        timestamp: "2025-05-20T10:00:00",
        responseTime: 100,
        client: "Website",
        apiName: "api-v1",
        userAgentOriginal: "Chrome/120",
        networkPeerAddress: "192.168.1.1",
      },
      {
        id: "tx002",
        url: "/api/v1/resources/users/profiles/settings/notifications",
        httpRequestMethod: "PUT",
        status: "Successful",
        httpResponseStatusCode: 200,
        timestamp: "2025-05-20T10:05:00",
        responseTime: 150,
        client: "Mobile App",
        apiName: "api-v1",
        userAgentOriginal: "MobileApp/2.0",
        networkPeerAddress: "192.168.1.2",
      },
      {
        id: "tx003",
        url: "/api/v2/admin/system/config/database",
        httpRequestMethod: "GET",
        status: "Successful",
        httpResponseStatusCode: 200,
        timestamp: "2025-05-20T10:10:00",
        responseTime: 200,
        client: "Admin Dashboard",
        apiName: "api-v2",
        userAgentOriginal: "AdminPanel/1.0",
        networkPeerAddress: "192.168.1.3",
      },
    ]),
    expandedNodes: new Set(["api-v1", "api-v1/api", "api-v1/api/v1"]),
    onSelect: fn(),
    onToggleExpand: fn(),
  },
  parameters: {
    docs: {
      description: {
        story:
          "Demonstrates deep nesting capabilities with complex API versioning and nested folder structures. Shows how the tree handles multiple levels efficiently.",
      },
    },
  },
};

export const EmptyState: Story = {
  args: {
    endpoints: [],
    onSelect: fn(),
    onToggleExpand: fn(),
  },
  parameters: {
    docs: {
      description: {
        story: "Empty state when no endpoints are provided. Shows a helpful message to guide users.",
      },
    },
  },
};

export const CustomTitle: Story = {
  args: {
    endpoints: endpointsOf(sampleTransactions.slice(0, 10)), // Smaller dataset
    title: "Service Registry",
    onSelect: fn(),
    onToggleExpand: fn(),
  },
  parameters: {
    docs: {
      description: {
        story: "Example with a custom title for different use cases. The sidebar can be adapted for various contexts.",
      },
    },
  },
};

// Interactive story with state management
export const Interactive: Story = {
  render: (args) => {
    const [selected, setSelected] = useState<Selection | null>(null);

    const handleSelect = (selection: Selection) => {
      setSelected(selection);
      args.onSelect?.(selection);
    };

    return (
      <div className="w-80 h-96">
        <TransactionsExplorerSidebar {...args} selected={selected} onSelect={handleSelect} />
      </div>
    );
  },
  args: {
    endpoints: endpointsOf(sampleTransactions),
  },
  parameters: {
    docs: {
      description: {
        story:
          "Fully interactive example with state management. Click to select nodes and expand/collapse the tree structure. This demonstrates the component's real-world behavior.",
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // Wait for the component to render
    await expect(canvas.getByText("API Endpoints")).toBeInTheDocument();

    // Click on the first API to expand it
    const firstApi = canvas.getByText("orders-api");
    await userEvent.click(firstApi);

    // Verify the API is selected and expanded by finding the parent container with proper class
    await expect(firstApi.closest('div[class*="bg-info-50"]')).toBeInTheDocument();
  },
};
