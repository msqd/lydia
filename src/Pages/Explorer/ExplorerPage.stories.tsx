import { DefaultLayout } from "@msqd/lydia/Components/Layouts";
import { ToastProvider } from "@msqd/lydia/Components/Toast";
import { useClientSideTransactions } from "@msqd/lydia/Elements/Transactions";
import { toDetailedTransaction } from "@msqd/lydia/Elements/Transactions/TransactionsDetailPage.samples";
import { endpointsOf, groupIds, isUnder, type Selection } from "@msqd/lydia/Models/Transactions/endpoints";
import type { DetailedTransaction, Transaction } from "@msqd/lydia/Models/Transactions/types";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { type ComponentType, useMemo, useRef, useState } from "react";
import { expect, userEvent, within } from "storybook/test";
import { ExplorerPage } from "./ExplorerPage";
import { ClientSideExplorerPage, type ClientSideExplorerPageProps } from "./ExplorerPage.samples";

const navigation = ["Overview", "Journal", "Explorer", "Alerts"].map((name) => ({
  name,
  href: "#",
  current: name === "Explorer",
}));

// Layout wrapper for consistent page presentation
const LayoutWrapper = (Story: React.ComponentType) => (
  <ToastProvider>
    <DefaultLayout navBarProps={{ navigation }}>
      <Story />
    </DefaultLayout>
  </ToastProvider>
);

// The docs table lists the page's own props (`component`); the stories' args are the in-memory stand-in's.
const meta = {
  title: "Pages/ExplorerPage",
  component: ExplorerPage as unknown as ComponentType<ClientSideExplorerPageProps>,
  render: (args) => <ClientSideExplorerPage {...args} />,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "**ExplorerPage** takes the tree's counts (`endpoints`), the transactions of the selected node (`transactions`, with the list props `page`, `total`, `onPageChange`, ...) and the full transaction of the drawer (`selectedTransaction`); it filters, sorts and paginates nothing itself. These stories drive it from memory with `ClientSideExplorerPage`, which stands in for a paginated API through `endpointsOf` and `useClientSideTransactions`: their args are the stand-in's (`transactions` is the whole dataset), not the page's props listed below.\n\n**ExplorerPage** provides a Windows Explorer-like interface for browsing API endpoints hierarchically. Features include:\n\n- **Tree View Navigation**: APIs at the top level with path segments as nested folders\n- **Minimal Transaction List**: Completely filter-free view for focused exploration\n- **Transaction Details**: Click any transaction to view details in a right drawer\n- **Server-Backed Tree**: The tree is drawn from the counts per API and path the consumer passes as `endpoints`; the page never discovers them from transactions\n- **Grouped Ids**: `endpointsOf` can group id-like segments into one `{id}` node (see the Grouped Ids story)\n- **Counts**: See transaction counts for each endpoint\n- **Responsive Design**: Split-pane layout optimized for exploration",
      },
    },
  },
  decorators: [LayoutWrapper],
} satisfies Meta<ClientSideExplorerPageProps>;

export default meta;
type Story = StoryObj<ClientSideExplorerPageProps>;

// Generate rich transaction data with various APIs and endpoints
const generateExplorerTransactions = (): DetailedTransaction[] => {
  const apis = [
    {
      name: "users-api",
      endpoints: [
        "/api/users",
        "/api/users/profile",
        "/api/users/settings",
        "/api/users/preferences",
        "/api/users/sessions",
        "/api/users/sessions/active",
        "/api/users/sessions/history",
        "/api/auth/login",
        "/api/auth/logout",
        "/api/auth/refresh",
        "/api/auth/verify",
        "/api/auth/2fa/enable",
        "/api/auth/2fa/verify",
      ],
    },
    {
      name: "orders-api",
      endpoints: [
        "/api/orders",
        "/api/orders/pending",
        "/api/orders/completed",
        "/api/orders/cancelled",
        "/api/orders/items",
        "/api/orders/items/add",
        "/api/orders/items/remove",
        "/api/orders/shipping",
        "/api/orders/shipping/track",
        "/api/orders/payment",
        "/api/orders/payment/refund",
      ],
    },
    {
      name: "products-api",
      endpoints: [
        "/api/products",
        "/api/products/search",
        "/api/products/categories",
        "/api/products/categories/electronics",
        "/api/products/categories/clothing",
        "/api/products/categories/books",
        "/api/products/inventory",
        "/api/products/inventory/update",
        "/api/products/reviews",
        "/api/products/reviews/add",
      ],
    },
    {
      name: "analytics-api",
      endpoints: [
        "/api/analytics/dashboard",
        "/api/analytics/reports",
        "/api/analytics/reports/daily",
        "/api/analytics/reports/weekly",
        "/api/analytics/reports/monthly",
        "/api/analytics/metrics",
        "/api/analytics/metrics/performance",
        "/api/analytics/metrics/usage",
        "/api/analytics/export",
      ],
    },
    {
      name: "notifications-api",
      endpoints: [
        "/api/notifications",
        "/api/notifications/email",
        "/api/notifications/sms",
        "/api/notifications/push",
        "/api/notifications/preferences",
        "/api/notifications/templates",
        "/api/notifications/history",
      ],
    },
  ];

  const transactions: Transaction[] = [];
  const baseTime = new Date();
  let id = 1;

  apis.forEach((api) => {
    api.endpoints.forEach((endpoint) => {
      // Generate 3-10 transactions per endpoint
      const transactionCount = Math.floor(Math.random() * 8) + 3;

      for (let i = 0; i < transactionCount; i++) {
        const timestamp = new Date(baseTime.getTime() - (id - 1) * 5 * 60 * 1000); // 5 minutes apart
        const methods =
          endpoint.includes("/add") || endpoint.includes("/update") || endpoint.includes("/login")
            ? ["POST"]
            : endpoint.includes("/remove") || endpoint.includes("/logout")
              ? ["DELETE"]
              : ["GET", "POST", "PUT"];
        const method = methods[Math.floor(Math.random() * methods.length)]!;

        // Vary response times and success rates by API type
        let responseTime: number;
        let status: "Successful" | "Failed";
        let httpResponseStatusCode: number;

        if (api.name === "analytics-api" && endpoint.includes("reports")) {
          // Analytics reports are slower
          responseTime = Math.floor(Math.random() * 2000) + 1000;
          status = Math.random() > 0.95 ? "Failed" : "Successful";
          httpResponseStatusCode = status === "Failed" ? 504 : 200;
        } else if (endpoint.includes("search")) {
          // Search endpoints have medium latency
          responseTime = Math.floor(Math.random() * 500) + 200;
          status = Math.random() > 0.98 ? "Failed" : "Successful";
          httpResponseStatusCode = status === "Failed" ? 500 : 200;
        } else {
          // Most endpoints are fast
          responseTime = Math.floor(Math.random() * 200) + 50;
          status = Math.random() > 0.97 ? "Failed" : "Successful";
          httpResponseStatusCode =
            status === "Failed" ? (Math.random() > 0.5 ? 404 : 500) : method === "POST" ? 201 : 200;
        }

        transactions.push({
          id: `tx${String(id).padStart(4, "0")}`,
          url: endpoint,
          httpRequestMethod: method,
          status,
          httpResponseStatusCode,
          timestamp: timestamp.toISOString(),
          responseTime,
          client: ["Mobile App", "Website", "Admin Dashboard", "External API"][Math.floor(Math.random() * 4)]!,
          apiName: api.name,
          userAgentOriginal: "ExplorerDemo/1.0",
          networkPeerAddress: `192.168.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`,
        });

        id++;
      }
    });
  });

  return transactions.map(toDetailedTransaction);
};

export const Default: Story = {
  args: {
    transactions: generateExplorerTransactions(),
  },
  parameters: {
    docs: {
      description: {
        story:
          "**Default ExplorerPage** with a rich dataset of 5 APIs and multiple nested endpoints. Click on any API name to see all its transactions, or drill down to specific endpoints. The minimal transaction list is completely filter-free for focused exploration - click any transaction to view full details in the drawer.",
      },
    },
  },
};

export const WithSimpleStructure: Story = {
  args: {
    transactions: (
      [
        {
          id: "tx001",
          url: "/api/users",
          httpRequestMethod: "GET",
          status: "Successful",
          httpResponseStatusCode: 200,
          timestamp: new Date().toISOString(),
          responseTime: 87,
          client: "Mobile App",
          apiName: "users-api",
          userAgentOriginal: "MyApp/1.0",
          networkPeerAddress: "192.168.1.1",
        },
        {
          id: "tx002",
          url: "/api/users/123",
          httpRequestMethod: "GET",
          status: "Successful",
          httpResponseStatusCode: 200,
          timestamp: new Date(Date.now() - 60000).toISOString(),
          responseTime: 92,
          client: "Website",
          apiName: "users-api",
          userAgentOriginal: "Chrome/120",
          networkPeerAddress: "192.168.1.2",
        },
        {
          id: "tx003",
          url: "/api/products",
          httpRequestMethod: "GET",
          status: "Successful",
          httpResponseStatusCode: 200,
          timestamp: new Date(Date.now() - 120000).toISOString(),
          responseTime: 156,
          client: "Admin Dashboard",
          apiName: "products-api",
          userAgentOriginal: "AdminPanel/2.0",
          networkPeerAddress: "192.168.1.3",
        },
      ] satisfies Transaction[]
    ).map(toDetailedTransaction),
  },
  parameters: {
    docs: {
      description: {
        story:
          "A simple example with just two APIs and a few endpoints, demonstrating the basic tree structure and transaction filtering.",
      },
    },
  },
};

export const DeepLinkedTransaction: Story = {
  args: {
    ...WithSimpleStructure.args,
    initialPath: { type: "api", apiName: "users-api", segments: [] },
    initialTransactionId: "tx002",
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(await body.findByText("Transaction Details")).toBeVisible();
    // The row of the deep-linked transaction is selected, so axe checks its text on the selected tint.
    // `hidden`: the open drawer makes the table behind it inert.
    await expect(body.getAllByRole("row", { selected: true, hidden: true })).toHaveLength(1);
  },
  parameters: {
    docs: {
      description: {
        story:
          "**Deep link to a transaction**: a consumer reading the id from a URL fetches that transaction and passes it as `selectedTransaction`, which opens the drawer; `selectedPath` selects a tree node the same way. Pair them with `onSelectTransaction` and `onSelectPath` to keep both in the URL.",
      },
    },
  },
};

const wiringTransactions = (WithSimpleStructure.args?.transactions ?? []) as DetailedTransaction[];

// Per-id latency of the stand-in API: the first row answers last, so its response lands after the second row's.
const SLOW_DETAIL_MS = 300;
const FAST_DETAIL_MS = 20;
const detailDelays: Record<string, number> = { tx001: SLOW_DETAIL_MS, tx002: FAST_DETAIL_MS };

// A stand-in for the request a consumer makes to its API: the detail of one transaction.
const fetchTransaction = async (id: string): Promise<DetailedTransaction | null> => {
  await new Promise((resolve) => setTimeout(resolve, detailDelays[id] ?? FAST_DETAIL_MS));
  return wiringTransactions.find((transaction) => transaction.id === id) ?? null;
};

/** The wiring a server-backed consumer writes: `onSelectTransaction(id)`, load the detail, `selectedTransaction`. */
function ServerBackedExplorerPage() {
  const [path, setPath] = useState<Selection | null>(null);
  // `null` from the first render makes the drawer controlled: the page opens it only on a detail.
  const [detail, setDetail] = useState<DetailedTransaction | null>(null);
  const endpoints = useMemo(() => endpointsOf(wiringTransactions), []);
  const underPath = useMemo(
    () => (path === null ? [] : wiringTransactions.filter((transaction) => isUnder(transaction, path))),
    [path],
  );
  const list = useClientSideTransactions(underPath);
  const latestId = useRef<string | null>(null);

  const handleSelectTransaction = async (id: string | null) => {
    latestId.current = id;
    const loaded = id === null ? null : await fetchTransaction(id);
    // Responses can land out of order: one for an id that is no longer the latest selection is stale.
    if (latestId.current === id) setDetail(loaded);
  };

  return (
    <ExplorerPage
      {...list}
      endpoints={endpoints}
      selectedPath={path}
      onSelectPath={setPath}
      selectedTransaction={detail}
      onSelectTransaction={handleSelectTransaction}
    />
  );
}

export const ControlledSelectedTransaction: Story = {
  render: () => <ServerBackedExplorerPage />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByText("users-api"));
    const rows = await canvas.findAllByRole("row");
    // Select tx001 (slow), then tx002 (fast): tx002's detail lands first, tx001's after it.
    await userEvent.click(within(rows[1]!).getByText("/api/users"));
    await userEvent.click(within(rows[2]!).getByText("/api/users/123"));
    const body = within(canvasElement.ownerDocument.body);
    await expect(await body.findByText("Transaction Details")).toBeVisible();
    await new Promise((resolve) => setTimeout(resolve, SLOW_DETAIL_MS + FAST_DETAIL_MS));
    const drawer = within(body.getByText("Transaction Details").closest("[role=dialog]") as HTMLElement);
    await expect(drawer.getAllByText("/api/users/123").length).toBeGreaterThan(0);
    await expect(drawer.queryByText("/api/users", { exact: true })).toBeNull();
  },
  parameters: {
    docs: {
      description: {
        story:
          "**Controlled `selectedTransaction`**: the drawer opens only on a detail the consumer passes. The list holds summaries, so `onSelectTransaction(id)` is where the consumer loads the full transaction from its API, then passes it as `selectedTransaction`; `null` closes the drawer. A response can arrive after the user chose another row, so the wiring keeps the latest selected id and ignores a response whose id is no longer it: a slow detail never replaces the one of the row now selected. Pass `null`, not `undefined`, from the first render: left `undefined` the page is uncontrolled and never opens the drawer. The list's pages come from `useClientSideTransactions` here, where a server would paginate.",
      },
    },
  },
};

export const WithDeepNesting: Story = {
  args: {
    transactions: (() => {
      const transactions: Transaction[] = [];
      const deepPaths = [
        "/api/v1/resources/users/profiles/settings/privacy",
        "/api/v1/resources/users/profiles/settings/notifications",
        "/api/v1/resources/users/profiles/settings/security",
        "/api/v1/resources/users/profiles/preferences",
        "/api/v1/resources/users/sessions",
        "/api/v2/resources/products/categories/electronics/phones",
        "/api/v2/resources/products/categories/electronics/laptops",
        "/api/v2/resources/products/inventory",
        "/api/v3/admin/system/config/database",
        "/api/v3/admin/system/config/cache",
        "/api/v3/admin/system/logs",
      ];

      deepPaths.forEach((path, index) => {
        for (let i = 0; i < 5; i++) {
          transactions.push({
            id: `tx${String(index * 5 + i + 1).padStart(3, "0")}`,
            url: path,
            httpRequestMethod: ["GET", "POST", "PUT"][Math.floor(Math.random() * 3)]!,
            status: Math.random() > 0.9 ? "Failed" : "Successful",
            httpResponseStatusCode: Math.random() > 0.9 ? 500 : 200,
            timestamp: new Date(Date.now() - (index * 5 + i) * 60000).toISOString(),
            responseTime: Math.floor(Math.random() * 300) + 50,
            client: "Deep Nesting Demo",
            apiName: path.includes("v1") ? "api-v1" : path.includes("v2") ? "api-v2" : "api-v3",
            userAgentOriginal: "TestClient/1.0",
            networkPeerAddress: `10.0.0.${index + 1}`,
          });
        }
      });

      return transactions.map(toDetailedTransaction);
    })(),
  },
  parameters: {
    docs: {
      description: {
        story:
          "Demonstrates deep nesting capabilities with API versioning and complex path hierarchies. Shows how the explorer handles multiple levels of folders and maintains performance with nested structures.",
      },
    },
  },
};

const groupedIdsTransactions = [
  ...Array.from({ length: 12 }, (_, i) => `/api/users/${i + 1}`),
  "/api/users/550e8400-e29b-41d4-a716-446655440000",
  "/api/users/01ARZ3NDEKTSV4RRFFQ69G5FAV",
  "/api/users/me",
].map((url, i) =>
  toDetailedTransaction({
    id: `id-${i}`,
    url,
    httpRequestMethod: "GET",
    status: "Successful",
    httpResponseStatusCode: 200,
    timestamp: new Date(Date.UTC(2025, 4, 20, 10, i)).toISOString(),
    responseTime: 100 + i,
    client: "Website",
    apiName: "users-api",
  }),
);

export const GroupedIds: Story = {
  args: { transactions: groupedIdsTransactions, groupSegment: groupIds },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByText("users-api"));
    await userEvent.click(canvas.getByText("api"));
    await userEvent.click(canvas.getByText("users"));
    await userEvent.click(canvas.getByRole("button", { name: /^\{id\}\s*14$/ }));
    // The header row and the 14 transactions of the ids.
    await expect(await canvas.findAllByRole("row")).toHaveLength(15);
  },
  parameters: {
    docs: {
      description: {
        story:
          "**Grouped ids**: one node per id gives a folder of thousands of rows. With `groupSegment`, the paths that only differ by an id are one `{id}` node, which counts and lists all their transactions. It is opt-in: without it, every segment is a node, as a server that does not know `{id}` expects. `endpointsOf` always needs it. To list a selected node, give it to `isUnder` too, or, in its place, to `useClientSideTransactions` with `selectedPath`.\n\n`groupIds` groups digits alone, 20 or more hexadecimal characters and dashes with a digit (UUIDs included) and ULIDs. A year is digits alone, so `/blog/2024` is grouped too. To group otherwise, pass your own function, which returns the name of the group or the segment as is: `(segment) => (/^(19|20)\\d\\d$/.test(segment) ? segment : groupIds(segment))` keeps the years.",
      },
    },
  },
};

export const WithFailedTransactions: Story = {
  args: {
    transactions: (() => {
      const transactions: Transaction[] = [];
      const errorScenarios = [
        { api: "auth-api", url: "/api/auth/login", code: 401, message: "Unauthorized" },
        { api: "auth-api", url: "/api/auth/verify", code: 403, message: "Forbidden" },
        { api: "payments-api", url: "/api/payments/process", code: 500, message: "Internal Server Error" },
        { api: "payments-api", url: "/api/payments/refund", code: 503, message: "Service Unavailable" },
        { api: "users-api", url: "/api/users/999", code: 404, message: "Not Found" },
        { api: "orders-api", url: "/api/orders/timeout", code: 504, message: "Gateway Timeout" },
      ];

      errorScenarios.forEach((scenario, index) => {
        // Add some successful transactions
        for (let i = 0; i < 3; i++) {
          transactions.push({
            id: `tx${String(index * 6 + i + 1).padStart(3, "0")}`,
            url: scenario.url,
            httpRequestMethod: "GET",
            status: "Successful",
            httpResponseStatusCode: 200,
            timestamp: new Date(Date.now() - (index * 6 + i) * 30000).toISOString(),
            responseTime: Math.floor(Math.random() * 200) + 50,
            client: "Error Demo",
            apiName: scenario.api,
            userAgentOriginal: "TestClient/1.0",
            networkPeerAddress: `192.168.${index + 1}.${i + 1}`,
          });
        }

        // Add failed transactions
        for (let i = 0; i < 3; i++) {
          transactions.push({
            id: `tx${String(index * 6 + i + 4).padStart(3, "0")}`,
            url: scenario.url,
            httpRequestMethod: ["POST", "PUT", "DELETE"][i % 3]!,
            status: "Failed",
            httpResponseStatusCode: scenario.code,
            timestamp: new Date(Date.now() - (index * 6 + i + 3) * 30000).toISOString(),
            responseTime: scenario.code === 504 ? 30000 : Math.floor(Math.random() * 500) + 100,
            client: "Error Demo",
            apiName: scenario.api,
            userAgentOriginal: "TestClient/1.0",
            networkPeerAddress: `192.168.${index + 1}.${i + 4}`,
          });
        }
      });

      return transactions.map(toDetailedTransaction);
    })(),
  },
  parameters: {
    docs: {
      description: {
        story:
          "Shows how the explorer displays APIs with high failure rates. Each API has a mix of successful and failed transactions, making it easy to identify problematic endpoints.",
      },
    },
  },
};

export const EmptyState: Story = {
  args: {
    transactions: [],
  },
  parameters: {
    docs: {
      description: {
        story:
          "Empty state when no transactions are available. Shows placeholder messages in both the tree view and transaction panel.",
      },
    },
  },
};
