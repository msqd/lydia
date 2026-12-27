import { Drawer } from "@msqd/lydia/Components/Dialog";
import { DefaultLayout } from "@msqd/lydia/Components/Layouts/DefaultLayout";
import { ToastProvider } from "@msqd/lydia/Components/Toast";
import { HeadingLevel } from "@msqd/lydia/Components/Typography";
import { useClientSideTransactions } from "@msqd/lydia/Elements/Transactions";
import { toDetailedTransaction } from "@msqd/lydia/Elements/Transactions/TransactionsDetailPage.samples";
import { deriveTransactionFacets } from "@msqd/lydia/Models/Transactions/facets";
import { filterTransactions } from "@msqd/lydia/Models/Transactions/filtering";
import type { Transaction } from "@msqd/lydia/Models/Transactions/types";
import { TransactionsDetailPage } from "@msqd/lydia/Pages/Transactions/Detail";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState } from "react";
import { expect, within } from "storybook/test";
import { TransactionsListPage, type TransactionsListPageProps } from "./TransactionsListPage";

// Layout wrapper for consistent page presentation
const LayoutWrapper = (Story: React.ComponentType) => (
  <ToastProvider>
    <DefaultLayout
      navBarProps={{
        navigation: [
          { name: "Overview", href: "#", current: false },
          { name: "Journal", href: "#", current: true },
          { name: "Explorer", href: "#", current: false },
          { name: "Editor", href: "#", current: false },
          { name: "Alerts", href: "#", current: false },
          { name: "System", href: "#", current: false },
        ],
      }}
    >
      <Story />
    </DefaultLayout>
  </ToastProvider>
);

/**
 * The page renders the transactions it is handed and reports intent upward. It never filters,
 * searches or paginates, so every story that wants working controls has to drive it. These ones
 * drive it with the client-side fallback, because Storybook has no backend.
 */
const Driven = ({ transactions, ...props }: TransactionsListPageProps) => (
  <TransactionsListPage {...props} {...useClientSideTransactions(transactions)} />
);

const meta = {
  title: "Pages/Transactions/List",
  component: TransactionsListPage,
  tags: ["autodocs"],
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component: [
          "TransactionsListPage lists API transactions with facets, search and pagination.",
          "",
          "**It does none of those three itself.** It renders the transactions it is given and reports every",
          "change through a callback, so a consumer filters where the whole dataset is, which for a server-backed",
          "consumer means server-side. Most stories here drive it with `useClientSideTransactions`, the in-memory",
          "fallback for consumers that have no backend, such as this Storybook.",
          "",
          "The same holds for the facet vocabulary: the values each facet offers come from the `facets` prop, so a",
          "facet given nothing offers nothing rather than inventing endpoints nobody called.",
        ].join("\n"),
      },
    },
  },
  decorators: [LayoutWrapper],
  render: (args) => <Driven {...args} />,
} satisfies Meta<typeof TransactionsListPage>;

export default meta;
type Story = StoryObj<typeof meta>;

// Generate more transaction data for better pagination demonstration
const generateExtendedTransactions = (count: number, random: () => number = Math.random): Transaction[] => {
  const baseTransactions = [
    {
      url: "/api/users/profile",
      httpRequestMethod: "GET",
      status: "Successful" as const,
      httpResponseStatusCode: 200,
      responseTime: 12,
      client: "Mobile App",
      apiName: "users-api",
      userAgentOriginal: "MyApp/2.5.0 (iOS)",
      cacheStatus: "hit" as const,
    },
    {
      url: "/api/orders",
      httpRequestMethod: "POST",
      status: "Successful" as const,
      httpResponseStatusCode: 201,
      responseTime: 156,
      client: "Website",
      apiName: "orders-api",
      userAgentOriginal: "Mozilla/5.0 (Chrome/120.0)",
      cacheStatus: "miss" as const,
    },
    {
      url: "/api/products/search",
      httpRequestMethod: "GET",
      status: "Successful" as const,
      httpResponseStatusCode: 200,
      responseTime: 18,
      client: "Mobile App",
      apiName: "catalog-api",
      userAgentOriginal: "ShopApp/3.1.2 (Android)",
      cacheStatus: "hit" as const,
    },
    {
      url: "/api/auth/login",
      httpRequestMethod: "POST",
      status: "Successful" as const,
      httpResponseStatusCode: 200,
      responseTime: 145,
      client: "Website",
      apiName: "auth-api",
      userAgentOriginal: "Mozilla/5.0 (Safari/17.0)",
      cacheStatus: "bypass" as const,
    },
    {
      url: "/api/payments/process",
      httpRequestMethod: "POST",
      status: "Successful" as const,
      httpResponseStatusCode: 200,
      responseTime: 412,
      client: "Mobile App",
      apiName: "payments-api",
      userAgentOriginal: "PayApp/1.8.5",
      cacheStatus: "miss" as const,
    },
    {
      url: "/api/inventory/check",
      httpRequestMethod: "GET",
      status: "Successful" as const,
      httpResponseStatusCode: 200,
      responseTime: 25,
      client: "Admin Dashboard",
      apiName: "inventory-api",
      userAgentOriginal: "AdminPanel/2.3.1",
      cached: true, // Legacy cached flag
    },
    {
      url: "/api/notifications/send",
      httpRequestMethod: "POST",
      status: "Successful" as const,
      httpResponseStatusCode: 202,
      responseTime: 89,
      client: "Backend Service",
      apiName: "notifications-api",
      userAgentOriginal: "NotificationService/1.0",
      cacheStatus: "miss" as const,
    },
    {
      url: "/api/analytics/track",
      httpRequestMethod: "POST",
      status: "Successful" as const,
      httpResponseStatusCode: 200,
      responseTime: 34,
      client: "Website",
      apiName: "analytics-api",
      userAgentOriginal: "AnalyticsSDK/2.1",
      cacheStatus: "miss" as const,
    },
    {
      url: "/api/users/404",
      httpRequestMethod: "GET",
      status: "Failed" as const,
      httpResponseStatusCode: 404,
      responseTime: 23,
      client: "Mobile App",
      apiName: "users-api",
      userAgentOriginal: "TestApp/1.0",
      cacheStatus: "miss" as const,
    },
    {
      url: "/api/auth/expired",
      httpRequestMethod: "POST",
      status: "Failed" as const,
      httpResponseStatusCode: 401,
      responseTime: 45,
      client: "Website",
      apiName: "auth-api",
      userAgentOriginal: "ExpiredSession/1.0",
      cacheStatus: "miss" as const,
    },
    {
      url: "/api/reports/heavy",
      httpRequestMethod: "GET",
      status: "Successful" as const,
      httpResponseStatusCode: 200,
      responseTime: 2340,
      client: "Admin Dashboard",
      apiName: "reports-api",
      userAgentOriginal: "ReportViewer/1.5",
      cacheStatus: "miss" as const,
    },
    {
      url: "/api/cache/warm",
      httpRequestMethod: "POST",
      status: "Successful" as const,
      httpResponseStatusCode: 200,
      responseTime: 280,
      client: "Backend Service",
      apiName: "cache-api",
      userAgentOriginal: "CacheWarmer/2.0",
      cacheStatus: "stale" as const,
    },
  ];

  const transactions: Transaction[] = [];
  const baseTime = new Date("2025-05-20T10:30:00");

  for (let i = 0; i < count; i++) {
    const baseIndex = i % baseTransactions.length;
    const base = baseTransactions[baseIndex]!;

    // Add some variation to response times
    const responseTimeVariation = random() * 20 - 10; // ±10ms variation for more realistic cache hits
    const adjustedResponseTime = Math.max(10, base.responseTime + responseTimeVariation);

    // Create timestamp going backwards in time
    const timestamp = new Date(baseTime.getTime() - i * 2 * 60 * 1000); // 2 minutes apart

    transactions.push({
      id: `tx${String(i + 1).padStart(3, "0")}`,
      url: base.url,
      httpRequestMethod: base.httpRequestMethod,
      status: base.status,
      httpResponseStatusCode: base.httpResponseStatusCode,
      timestamp: timestamp.toISOString(),
      responseTime: Math.round(adjustedResponseTime),
      client: base.client,
      apiName: base.apiName,
      userAgentOriginal: base.userAgentOriginal,
      networkPeerAddress: `192.168.${Math.floor(i / 250) + 1}.${(i % 250) + 1}`,
      ...(base.cacheStatus && { cacheStatus: base.cacheStatus }),
      ...(base.cached && { cached: base.cached }),
    });
  }

  return transactions;
};

export const TransactionsList: Story = {
  args: {
    transactions: generateExtendedTransactions(85), // More than 4 pages with default pagination
  },
  parameters: {
    docs: {
      description: {
        story:
          "Default view of the transactions list with extended data (85 transactions) showing transaction history with filtering and pagination capabilities. Navigate through multiple pages to see the full dataset.",
      },
    },
  },
};

export const WithCustomBackground: Story = {
  args: {
    className: "bg-gray-50 p-6",
    transactions: generateExtendedTransactions(120), // Even more data for this story
  },
  parameters: {
    docs: {
      description: {
        story:
          "Transactions list with a custom background color and padding, demonstrating style customization through props. Contains 120 transactions (6 pages) to showcase pagination.",
      },
    },
  },
};

// Each generation of the drawer list differs from the last (a counter, not a seed): a list regenerated on every
// render would redraw its durations on each click, and the play test must see it every run. The jitter steps
// the first rows' durations by a whole millisecond (13 to 21 ms for the 12 ms profile call), above the 10 ms floor.
let drawerGeneration = 0;
const generateDrawerTransactions = (): Transaction[] => {
  const jitter = 0.55 + (drawerGeneration++ % 9) * 0.05;
  return generateExtendedTransactions(95, () => jitter);
};

// Built once: a list regenerated on every render would redraw its durations on each click.
const drawerTransactions = generateDrawerTransactions();

// Interactive story with drawer functionality
const TransactionsListWithDrawer = () => {
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);

  const handleTransactionSelect = (transaction: Transaction) => {
    setSelectedTransaction(transaction);
  };

  const handleCloseDrawer = () => {
    setSelectedTransaction(null);
  };

  return (
    <>
      <TransactionsListPage
        onTransactionSelect={handleTransactionSelect}
        isDrawerOpen={!!selectedTransaction}
        selectedId={selectedTransaction?.id ?? null}
        transactions={drawerTransactions}
      />

      <Drawer
        isOpen={!!selectedTransaction}
        onClose={handleCloseDrawer}
        title="Transaction Details"
        description="Detailed view of the selected HTTP transaction"
        size="md"
        position="right"
        backdrop={false}
      >
        {selectedTransaction && (
          // The drawer title is an h2: the detail's headings go below it.
          <HeadingLevel level={2}>
            <TransactionsDetailPage transaction={toDetailedTransaction(selectedTransaction)} />
          </HeadingLevel>
        )}
      </Drawer>
    </>
  );
};

const durationPattern = /^\d+([.,]\d)?\s(ms|s)$/;
const normaliseSpaces = (text: string | null) => (text ?? "").replace(/\u00a0/g, " ");

const openDrawerAndCompareDurations: NonNullable<Story["play"]> = async ({ canvas, userEvent }) => {
  const urls = ["/api/users/profile", "/api/reports/heavy"];
  for (const [index, url] of urls.entries()) {
    const row = (await canvas.findAllByText(url))[0]?.closest("tr");
    if (!row) throw new Error(`No row for ${url}`);
    const duration = normaliseSpaces(within(row).getByText(durationPattern).textContent);

    await userEvent.click(row);
    const drawer = (await canvas.findByRole("heading", { name: "Transaction Details" })).closest(
      "[data-drawer-content]",
    ) as HTMLElement;
    await userEvent.click(within(drawer).getByRole("button", { name: new RegExp(url), expanded: false }));
    const field = (await within(drawer).findByText("Duration")).nextElementSibling;
    await expect(normaliseSpaces(field?.textContent ?? null)).toBe(duration);

    // The click redraws the list: the highlighted row must still agree with the drawer.
    const selectedRow = canvas.getByRole("row", { selected: true });
    await expect(normaliseSpaces(within(selectedRow).getByText(durationPattern).textContent)).toBe(
      normaliseSpaces(field?.textContent ?? null),
    );
    // The last row stays selected with its drawer open: the accessibility check runs on that state.
    if (index < urls.length - 1) {
      await userEvent.click(within(drawer).getByRole("button", { name: "Close drawer" }));
    }
  }
};

export const WithDrawerDetail: Story = {
  args: { transactions: [] },
  render: () => <TransactionsListWithDrawer />,
  play: openDrawerAndCompareDurations,
  parameters: {
    docs: {
      description: {
        story:
          "Interactive transactions list that opens a medium-sized drawer on the right when a transaction is selected. Click on any transaction row to see the detailed view in the drawer.",
      },
    },
  },
};

/** The same click-through on a 390 px phone, the width the play test is held to. */
export const WithDrawerDetailNarrow: Story = {
  ...WithDrawerDetail,
  tags: ["!autodocs"],
  parameters: { viewport: { options: { phone: { name: "Phone", styles: { width: "390px", height: "844px" } } } } },
  globals: { viewport: { value: "phone" } },
  play: async (context) => {
    await expect(window.innerWidth).toBe(390);
    await openDrawerAndCompareDurations(context);
  },
};

// Generate extended outliers data with cycling pattern
const generateExtendedOutliers = (count: number): Transaction[] => {
  const transactions: Transaction[] = [];
  const baseTime = new Date("2025-05-20T10:30:00");

  for (let i = 0; i < count; i++) {
    const cycle = i % 6; // 6 different patterns
    const timestamp = new Date(baseTime.getTime() - i * 90 * 1000); // 90 seconds apart

    let transaction: Transaction;

    switch (cycle) {
      case 0:
        transaction = {
          id: `tx-ultra-fast-${i + 1}`,
          url: "/api/health",
          httpRequestMethod: "GET",
          status: "Successful",
          httpResponseStatusCode: 200,
          timestamp: timestamp.toISOString(),
          responseTime: Math.floor(Math.random() * 8) + 2, // 2-10ms
          client: "Health Check",
          apiName: "health-api",
          userAgentOriginal: "HealthBot/1.0",
          networkPeerAddress: `127.0.0.${(i % 254) + 1}`,
          cacheStatus: "hit", // Ultra fast responses are cache hits
        };
        break;
      case 1:
        transaction = {
          id: `tx-normal-${i + 1}`,
          url: "/api/users/profile",
          httpRequestMethod: "GET",
          status: "Successful",
          httpResponseStatusCode: 200,
          timestamp: timestamp.toISOString(),
          responseTime: Math.floor(Math.random() * 100) + 50, // 50-150ms
          client: "Mobile App",
          apiName: "users-api",
          userAgentOriginal: "MyApp/2.5.0",
          networkPeerAddress: `192.168.1.${(i % 254) + 1}`,
          // Mix of cache statuses for normal requests
          cacheStatus: Math.random() < 0.3 ? "hit" : Math.random() < 0.7 ? "miss" : "stale",
        };
        break;
      case 2:
        transaction = {
          id: `tx-slow-${i + 1}`,
          url: "/api/reports/analytics",
          httpRequestMethod: "POST",
          status: "Successful",
          httpResponseStatusCode: 200,
          timestamp: timestamp.toISOString(),
          responseTime: Math.floor(Math.random() * 5000) + 3000, // 3-8 seconds
          client: "Analytics Dashboard",
          apiName: "analytics-api",
          userAgentOriginal: "AnalyticsApp/1.0",
          networkPeerAddress: `172.16.0.${(i % 254) + 1}`,
        };
        break;
      case 3:
        transaction = {
          id: `tx-ultra-slow-${i + 1}`,
          url: "/api/batch/export",
          httpRequestMethod: "GET",
          status: "Successful",
          httpResponseStatusCode: 200,
          timestamp: timestamp.toISOString(),
          responseTime: Math.floor(Math.random() * 10000) + 10000, // 10-20 seconds
          client: "Export Service",
          apiName: "export-api",
          userAgentOriginal: "ExportBot/3.0",
          networkPeerAddress: `172.16.10.${(i % 254) + 1}`,
        };
        break;
      case 4:
        transaction = {
          id: `tx-timeout-${i + 1}`,
          url: "/api/external/third-party",
          httpRequestMethod: "POST",
          status: "Failed",
          httpResponseStatusCode: 504,
          timestamp: timestamp.toISOString(),
          responseTime: Math.floor(Math.random() * 15000) + 25000, // 25-40 seconds
          client: "Integration Service",
          apiName: "external-api",
          userAgentOriginal: "IntegrationBot/1.5",
          networkPeerAddress: `203.0.113.${(i % 254) + 1}`,
        };
        break;
      case 5: {
        const isSearchCached = Math.random() < 0.4;
        transaction = {
          id: `tx-mixed-${i + 1}`,
          url: "/api/search/query",
          httpRequestMethod: "POST",
          status: "Successful",
          httpResponseStatusCode: 200,
          timestamp: timestamp.toISOString(),
          responseTime: isSearchCached ? Math.floor(Math.random() * 50) + 20 : Math.floor(Math.random() * 2000) + 200, // 20-70ms if cached, 200ms-2.2s otherwise
          client: "Search Engine",
          apiName: "search-api",
          userAgentOriginal: "SearchApp/2.1",
          networkPeerAddress: `10.0.1.${(i % 254) + 1}`,
          // Sometimes use legacy cached flag
          ...(isSearchCached && (Math.random() < 0.5 ? { cacheStatus: "hit" as const } : { cached: true })),
        };
        break;
      }
      default:
        throw new Error(`Unexpected cycle ${cycle}`);
    }

    transactions.push(transaction);
  }

  return transactions;
};

// Generate extended bad performance data
const generateExtendedBadPerformance = (count: number): Transaction[] => {
  const transactions: Transaction[] = [];
  const baseTime = new Date("2025-05-20T10:30:00");

  const badEndpoints = [
    {
      url: "/api/search/complex-query",
      method: "POST",
      client: "Search Engine",
      api: "search-api",
      minTime: 3000,
      maxTime: 6000,
    },
    {
      url: "/api/database/heavy-query",
      method: "GET",
      client: "Admin Dashboard",
      api: "database-api",
      minTime: 4000,
      maxTime: 8000,
    },
    {
      url: "/api/ml/model-inference",
      method: "POST",
      client: "ML Service",
      api: "ml-api",
      minTime: 5000,
      maxTime: 10000,
    },
    {
      url: "/api/image/bulk-processing",
      method: "POST",
      client: "Image Service",
      api: "image-api",
      minTime: 7000,
      maxTime: 15000,
    },
    {
      url: "/api/cache/rebuild",
      method: "POST",
      client: "Cache Service",
      api: "cache-api",
      minTime: 10000,
      maxTime: 20000,
    },
    {
      url: "/api/backup/full-system",
      method: "POST",
      client: "Backup Service",
      api: "backup-api",
      minTime: 15000,
      maxTime: 30000,
    },
  ];

  for (let i = 0; i < count; i++) {
    const endpointIndex = i % badEndpoints.length;
    const endpoint = badEndpoints[endpointIndex]!;
    const timestamp = new Date(baseTime.getTime() - i * 120 * 1000); // 2 minutes apart

    const responseTime = Math.floor(Math.random() * (endpoint.maxTime - endpoint.minTime)) + endpoint.minTime;
    const isFailed = responseTime > 20000 && Math.random() < 0.3; // 30% chance of failure for very slow requests

    transactions.push({
      id: `tx-bad-${i + 1}`,
      url: endpoint.url,
      httpRequestMethod: endpoint.method,
      status: isFailed ? "Failed" : "Successful",
      httpResponseStatusCode: isFailed ? (Math.random() < 0.5 ? 500 : 504) : 200,
      timestamp: timestamp.toISOString(),
      responseTime: responseTime,
      client: endpoint.client,
      apiName: endpoint.api,
      userAgentOriginal: `${endpoint.client.replace(/\s+/g, "")}/${Math.floor(Math.random() * 3) + 1}.${Math.floor(Math.random() * 10)}`,
      networkPeerAddress: `172.16.${Math.floor(i / 254) + 1}.${(i % 254) + 1}`,
    });
  }

  return transactions;
};

export const WithPerformanceOutliers: Story = {
  args: {
    transactions: generateExtendedOutliers(72), // 3+ pages of outlier data
  },
  parameters: {
    docs: {
      description: {
        story:
          "Transactions list showcasing performance outliers with extremely fast responses (2-10ms), normal responses (50-150ms), slow responses (3-8s), and extremely slow responses (10-40s). Contains 72 transactions across multiple pages to demonstrate how TPDEX badges clearly differentiate performance levels throughout a large dataset.",
      },
    },
  },
};

export const WithBadPerformance: Story = {
  args: {
    transactions: generateExtendedBadPerformance(60), // 3 pages of bad performance data
  },
  parameters: {
    docs: {
      description: {
        story:
          "Transactions list focusing on bad performance scenarios with consistently slow response times (3-30 seconds). Contains 60 transactions showing various problematic endpoints with some failures. This demonstrates how the TPDEX system helps identify services that need optimization across multiple pages of data.",
      },
    },
  },
};

export const WithHighVolumeData: Story = {
  args: {
    transactions: generateExtendedTransactions(250), // 12+ pages of data
    itemsPerPage: 20,
  },
  parameters: {
    docs: {
      description: {
        story:
          "High-volume transactions list with 250 transactions (12+ pages) demonstrating the interface behavior with a large dataset. Perfect for testing pagination, performance, and overall user experience with substantial data loads. Shows how the interface handles realistic enterprise-scale transaction volumes.",
      },
    },
  },
};

// Custom transaction data specifically for showcasing cache features
const cachedTransactions: Transaction[] = [
  {
    id: "tx-cache-1",
    url: "/api/static/assets/logo.png",
    httpRequestMethod: "GET",
    status: "Successful",
    httpResponseStatusCode: 200,
    timestamp: "2025-05-20T10:30:00",
    responseTime: 8,
    client: "Website",
    apiName: "cdn-api",
    userAgentOriginal: "Mozilla/5.0",
    networkPeerAddress: "192.168.1.100",
    cacheStatus: "hit",
  },
  {
    id: "tx-cache-2",
    url: "/api/products/catalog",
    httpRequestMethod: "GET",
    status: "Successful",
    httpResponseStatusCode: 200,
    timestamp: "2025-05-20T10:29:30",
    responseTime: 12,
    client: "Mobile App",
    apiName: "catalog-api",
    userAgentOriginal: "ShopApp/3.1.2",
    networkPeerAddress: "192.168.1.101",
    cacheStatus: "hit",
  },
  {
    id: "tx-cache-3",
    url: "/api/config/settings",
    httpRequestMethod: "GET",
    status: "Successful",
    httpResponseStatusCode: 200,
    timestamp: "2025-05-20T10:29:00",
    responseTime: 15,
    client: "Admin Dashboard",
    apiName: "config-api",
    userAgentOriginal: "AdminPanel/2.3.1",
    networkPeerAddress: "172.16.0.25",
    cached: true, // Legacy cache flag
  },
  {
    id: "tx-cache-4",
    url: "/api/users/profile",
    httpRequestMethod: "GET",
    status: "Successful",
    httpResponseStatusCode: 200,
    timestamp: "2025-05-20T10:28:30",
    responseTime: 145,
    client: "Mobile App",
    apiName: "users-api",
    userAgentOriginal: "MyApp/2.5.0",
    networkPeerAddress: "192.168.1.102",
    cacheStatus: "miss",
  },
  {
    id: "tx-cache-5",
    url: "/api/news/feed",
    httpRequestMethod: "GET",
    status: "Successful",
    httpResponseStatusCode: 200,
    timestamp: "2025-05-20T10:28:00",
    responseTime: 280,
    client: "Website",
    apiName: "content-api",
    userAgentOriginal: "Mozilla/5.0",
    networkPeerAddress: "192.168.1.103",
    cacheStatus: "stale",
  },
  {
    id: "tx-cache-6",
    url: "/api/auth/login",
    httpRequestMethod: "POST",
    status: "Successful",
    httpResponseStatusCode: 200,
    timestamp: "2025-05-20T10:27:30",
    responseTime: 120,
    client: "Website",
    apiName: "auth-api",
    userAgentOriginal: "Mozilla/5.0",
    networkPeerAddress: "192.168.1.104",
    cacheStatus: "bypass",
  },
  {
    id: "tx-cache-7",
    url: "/api/translations/en-US",
    httpRequestMethod: "GET",
    status: "Successful",
    httpResponseStatusCode: 200,
    timestamp: "2025-05-20T10:27:00",
    responseTime: 5,
    client: "Mobile App",
    apiName: "i18n-api",
    userAgentOriginal: "MyApp/2.5.0",
    networkPeerAddress: "192.168.1.105",
    cacheStatus: "hit",
  },
  {
    id: "tx-cache-8",
    url: "/api/reports/generate",
    httpRequestMethod: "POST",
    status: "Successful",
    httpResponseStatusCode: 200,
    timestamp: "2025-05-20T10:26:30",
    responseTime: 2340,
    client: "Admin Dashboard",
    apiName: "reports-api",
    userAgentOriginal: "AdminPanel/2.3.1",
    networkPeerAddress: "172.16.0.26",
    cacheStatus: "miss",
  },
  {
    id: "tx-cache-9",
    url: "/api/inventory/stock",
    httpRequestMethod: "GET",
    status: "Successful",
    httpResponseStatusCode: 200,
    timestamp: "2025-05-20T10:26:00",
    responseTime: 450,
    client: "Backend Service",
    apiName: "inventory-api",
    userAgentOriginal: "InventoryBot/1.0",
    networkPeerAddress: "172.16.10.5",
    cacheStatus: "stale",
  },
  {
    id: "tx-cache-10",
    url: "/api/payments/process",
    httpRequestMethod: "POST",
    status: "Successful",
    httpResponseStatusCode: 200,
    timestamp: "2025-05-20T10:25:30",
    responseTime: 310,
    client: "Mobile App",
    apiName: "payments-api",
    userAgentOriginal: "PayApp/1.8.5",
    networkPeerAddress: "192.168.1.106",
    cacheStatus: "bypass",
  },
];

export const WithCacheStatus: Story = {
  args: {
    transactions: cachedTransactions,
  },
  parameters: {
    docs: {
      description: {
        story:
          "Transactions list specifically showcasing cache status indicators. Shows all cache states: HIT (green, fast responses), MISS (gray, normal responses), STALE (yellow, served from stale cache), and BYPASS (blue, cache was bypassed). Also includes legacy cached=true support. Notice how cache hits typically have excellent performance (< 20ms).",
      },
    },
  },
};

export const Filtered: Story = {
  args: {
    transactions: generateExtendedTransactions(85),
  },
  render: (args) => <Driven {...args} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByText("filters"));
    await userEvent.click((await canvas.findAllByRole("checkbox"))[0]!);
  },
  parameters: {
    docs: {
      description: {
        story:
          "A facet selected. The page reports the selection and re-renders whatever it is handed back; here the client-side fallback is what narrows the list.",
      },
    },
  },
};

const queriedTransactions: Transaction[] = [
  "/api/search?q=user",
  "/api/search?q=order",
  "/api/search?q=invoice&page=2",
  "/api/search",
  "/api/reports?period=daily",
  "/api/reports?period=weekly",
  "/api/health",
].map((url, index) => ({
  id: `tx-query-${index}`,
  url,
  httpRequestMethod: "GET",
  status: "Successful",
  httpResponseStatusCode: 200,
  timestamp: `2025-05-20T10:3${index}:00`,
  responseTime: 40 + index * 25,
  apiName: "catalog-api",
}));

const SavedQueryList = ({ transactions }: { transactions: Transaction[] }) => (
  <TransactionsListPage
    {...useClientSideTransactions(transactions, { initialFilters: { endpoint: ["/api/search?q=user"] } })}
  />
);

export const EndpointsByPath: Story = {
  args: { transactions: queriedTransactions },
  render: (args) => <SavedQueryList transactions={args.transactions} />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByText("filters"));
    await expect(await canvas.findByRole("checkbox", { name: /^\/api\/search 4$/ })).toBeChecked();
    await expect(canvas.getByRole("checkbox", { name: /^\/api\/reports 2$/ })).not.toBeChecked();
  },
  parameters: {
    docs: {
      description: {
        story:
          "The endpoint facet goes by path: the queries of one path are one option. A saved filter that holds a query, here `/api/search?q=user`, ticks its path and matches all of it.",
      },
    },
  },
};

export const EmptyBecauseFiltered: Story = {
  args: {
    transactions: [],
    filters: { method: ["TRACE"] },
    search: "",
    onFiltersChange: () => undefined,
    onResetFilters: () => undefined,
    onSearchChange: () => undefined,
    onPageChange: () => undefined,
  },
  render: (args) => <TransactionsListPage {...args} />,
  parameters: {
    docs: {
      description: {
        story:
          "No results **for these filters**. Distinct from having no data: the page says the filters matched nothing and offers a way out of the dead end.",
      },
    },
  },
};

export const Empty: Story = {
  args: {
    transactions: [],
    filters: {},
    search: "",
    onFiltersChange: () => undefined,
    onResetFilters: () => undefined,
    onSearchChange: () => undefined,
    onPageChange: () => undefined,
  },
  render: (args) => <TransactionsListPage {...args} />,
  parameters: {
    docs: {
      description: {
        story:
          "Nothing to show and nothing narrowing it. An untouched facet arrives as an empty array, which is not a filter, so this stays the no-data message rather than blaming the filters.",
      },
    },
  },
};

export const Loading: Story = {
  args: {
    transactions: [],
    isLoading: true,
    filters: { method: ["GET"] },
    search: "",
    onFiltersChange: () => undefined,
    onResetFilters: () => undefined,
    onSearchChange: () => undefined,
    onPageChange: () => undefined,
  },
  render: (args) => <TransactionsListPage {...args} />,
  parameters: {
    docs: {
      description: {
        story:
          "Fetching. An empty list means nothing until the fetch resolves, so the table draws placeholder rows under its real header instead of claiming a result it does not have. The filters stay set and the pagination frame stays in place, so the layout does not jump when rows arrive.",
      },
    },
  },
};

// The case a real consumer has: view state lives in the URL, the page is told what to show, and a
// reload restores the view. Storybook has no router, so this reads and writes the iframe's hash.
const UrlDrivenList = ({ transactions }: { transactions: Transaction[] }) => {
  const [query, setQuery] = useState(() => new URLSearchParams(window.location.hash.slice(1)));

  useEffect(() => {
    const follow = () => setQuery(new URLSearchParams(window.location.hash.slice(1)));
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);

  const navigate = (next: URLSearchParams) => {
    window.location.hash = next.toString();
    setQuery(next);
  };

  const methods = query.getAll("method");
  const search = query.get("q") ?? "";
  const page = Number(query.get("page") ?? 1);

  const matching = filterTransactions(transactions, {
    filters: { method: methods },
    search,
  });
  const itemsPerPage = 20;

  return (
    <div className="space-y-2">
      <p className="px-4 pt-4 font-mono text-xs text-gray-500">
        #{query.toString() || "(no state yet, pick a method or search)"}
      </p>
      <TransactionsListPage
        transactions={matching.slice((page - 1) * itemsPerPage, page * itemsPerPage)}
        total={matching.length}
        itemsPerPage={itemsPerPage}
        page={page}
        filters={{ method: methods }}
        facets={deriveTransactionFacets(transactions)}
        search={search}
        onFiltersChange={(name, value) => {
          const next = new URLSearchParams(query);
          next.delete(name);
          for (const entry of (value as string[]) ?? []) {
            next.append(name, entry);
          }
          next.delete("page");
          navigate(next);
        }}
        onResetFilters={() => navigate(new URLSearchParams())}
        onSearchChange={(term) => {
          const next = new URLSearchParams(query);
          if (term) {
            next.set("q", term);
          } else {
            next.delete("q");
          }
          next.delete("page");
          navigate(next);
        }}
        onPageChange={(next) => {
          const params = new URLSearchParams(query);
          params.set("page", String(next));
          navigate(params);
        }}
      />
    </div>
  );
};

export const DrivenFromTheUrl: Story = {
  args: {
    transactions: generateExtendedTransactions(85),
  },
  render: (args) => <UrlDrivenList transactions={args.transactions} />,
  parameters: {
    docs: {
      description: {
        story:
          "The whole controlled loop, and the shape a real consumer has. Every facet, term and page lands in the URL; the page is told what to show and shows exactly that. Reload the iframe and the view comes back, which is the point of not holding this state inside the page.",
      },
    },
  },
};

export const FacetsFromAConsumer: Story = {
  args: {
    transactions: generateExtendedTransactions(20),
    filters: {},
    search: "",
    total: 4820,
    itemsPerPage: 20,
    page: 1,
    facets: {
      endpoint: [
        { name: "/v1/checkout", label: "/v1/checkout", count: 3120 },
        { name: "/v1/cart", label: "/v1/cart", count: 1700 },
      ],
      method: [
        { name: "POST", label: "POST", count: 4700 },
        { name: "PROPFIND", label: "PROPFIND", count: 120 },
      ],
      status: [{ name: "2", label: "2xx", count: 4820, under: [{ name: "200", label: "200", count: 4820 }] }],
      flags: [{ name: "favorite", label: "Favorite", count: 31 }],
    },
    onFiltersChange: () => undefined,
    onResetFilters: () => undefined,
    onSearchChange: () => undefined,
    onPageChange: () => undefined,
  },
  render: (args) => <TransactionsListPage {...args} />,
  parameters: {
    docs: {
      description: {
        story:
          "The server-backed case: options and counts come from the consumer and describe its whole dataset, not the 20 rows on screen. `PROPFIND` and the `Flags` values are both things no built-in list could have contained, and the counts are larger than anything the page can see.",
      },
    },
  },
};

export const FacetsWithNothingToOffer: Story = {
  args: {
    transactions: generateExtendedTransactions(20),
    filters: {},
    search: "",
    facets: {},
    onFiltersChange: () => undefined,
    onResetFilters: () => undefined,
    onSearchChange: () => undefined,
    onPageChange: () => undefined,
  },
  render: (args) => <TransactionsListPage {...args} />,
  parameters: {
    docs: {
      description: {
        story:
          "A consumer that supplied no options. Each facet says so, rather than offering `/api/users` and claiming 245 of them the way this sidebar used to whatever it was passed.",
      },
    },
  },
};

const ControlledSidebar = ({ transactions }: { transactions: Transaction[] }) => {
  const [filtersOpen, setFiltersOpen] = useState(true);
  return (
    <>
      <p className="px-4 pt-2 text-sm" data-testid="consumer-state">
        Consumer state: filtersOpen = {String(filtersOpen)}
      </p>
      <Driven transactions={transactions} filtersOpen={filtersOpen} onFiltersOpenChange={setFiltersOpen} />
    </>
  );
};

const WithFavouritesList = ({ transactions }: { transactions: Transaction[] }) => {
  const [favorites, setFavorites] = useState<ReadonlySet<string>>(new Set());
  const toggle = (id: string, favorite: boolean) =>
    setFavorites((current) => {
      const next = new Set(current);
      if (favorite) next.add(id);
      else next.delete(id);
      return next;
    });
  return <Driven transactions={transactions} favorites={favorites} onFavoriteChange={toggle} />;
};

export const WithFavourites: Story = {
  args: { transactions: generateExtendedTransactions(85) },
  render: (args) => <WithFavouritesList transactions={args.transactions} />,
  play: async ({ canvas, userEvent }) => {
    const stars = await canvas.findAllByRole("button", { name: /^Favourite / });
    await userEvent.click(stars[2]!);
    await expect(stars[2]).toHaveAttribute("aria-pressed", "true");

    await userEvent.click((await canvas.findAllByRole("button", { name: /next/i }))[0]!);
    const nextPageStars = await canvas.findAllByRole("button", { name: /^Favourite / });
    await expect(nextPageStars[2]).toHaveAttribute("aria-pressed", "false");
  },
  parameters: {
    docs: {
      description: {
        story:
          "Favourites are the consumer's state: the page shows the ids in `favorites` and reports a toggle through `onFavoriteChange`. Without `onFavoriteChange` there is no star column.",
      },
    },
  },
};

export const ControlledFilters: Story = {
  args: { transactions: generateExtendedTransactions(25) },
  render: (args) => <ControlledSidebar transactions={args.transactions} />,
  parameters: {
    docs: {
      description: {
        story:
          "The consumer owns the sidebar state through `filtersOpen` and `onFiltersOpenChange`, and persists it if it wants to. Left out, the page keeps its own state, closed at first.",
      },
    },
  },
};

export const TwoInstances: Story = {
  args: { transactions: generateExtendedTransactions(25) },
  render: (args) => (
    <div className="grid grid-cols-2 gap-4">
      <Driven transactions={args.transactions} aria-label="Errors" />
      <Driven transactions={args.transactions} aria-label="Slow requests" />
    </div>
  ),
  parameters: {
    docs: {
      description: {
        story:
          "Each page keeps its own sidebar state: collapsing one leaves the other. Each is named with `aria-label`, which also names its pagination landmarks apart.",
      },
    },
  },
};
