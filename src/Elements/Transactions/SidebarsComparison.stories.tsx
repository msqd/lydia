import { useFacetState } from "@msqd/lydia/Components/Facets";
import type { Filters } from "@msqd/lydia/Models/Filters";
import { endpointsOf } from "@msqd/lydia/Models/Transactions/endpoints";
import { deriveTransactionFacets } from "@msqd/lydia/Models/Transactions/facets";
import { manyTransactions } from "@msqd/lydia/Models/Transactions/manyTransactions.samples";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { type Selection, TransactionsExplorerSidebar } from "./TransactionsExplorerSidebar";
import { TransactionsFiltersSidebar } from "./TransactionsFiltersSidebar";

const meta: Meta = {
  title: "Elements/Transactions/SidebarsComparison",
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "**Sidebars Comparison** shows both TransactionsFiltersSidebar and TransactionsExplorerSidebar side by side for UI coherence evaluation. This allows for visual comparison of styling, spacing, and design consistency between the two related components.",
      },
    },
  },
  tags: ["autodocs"],
};

export default meta;
type Story = StoryObj<typeof meta>;

const sampleTransactions = manyTransactions(40);
const usersApi: Selection = { type: "api", apiName: "users-api", segments: [] };

// Sample filters for the filters sidebar
const sampleFilters: Filters = {
  endpoint: ["/api/users", "/api/orders"],
  method: ["GET", "POST"],
  status: ["2", "4"],
  flags: ["favorite"],
  tags: ["production"],
  time: {
    startDate: "2024-01-01",
    endDate: "2024-01-31",
  },
  tpdex: { min: 30, max: 70 },
};

export const SideBySide: Story = {
  render: () => {
    // State for filters sidebar
    const { filters, handleFilterChange, resetFilters } = useFacetState(sampleFilters);

    // State for explorer sidebar
    const [selected, setSelected] = useState<Selection | null>(usersApi);

    return (
      <div className="p-6 bg-gray-50 min-h-screen">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Sidebars Design Comparison</h1>
          <p className="text-gray-600">
            Compare the visual consistency between TransactionsFiltersSidebar and TransactionsExplorerSidebar. Both
            components should share similar header styling, spacing, and overall design language.
          </p>
        </div>

        <div className="flex gap-6 items-start">
          {/* Filters Sidebar */}
          <div className="flex-shrink-0">
            <h2 className="text-lg font-semibold text-gray-800 mb-3">Filters Sidebar</h2>
            <div className="w-80">
              <TransactionsFiltersSidebar
                filters={filters}
                onFiltersChange={handleFilterChange}
                onResetFilters={resetFilters}
                facets={deriveTransactionFacets(sampleTransactions)}
                title="Filters"
                showDefaultHeader={true}
              />
            </div>
          </div>

          {/* Explorer Sidebar */}
          <div className="flex-shrink-0">
            <h2 className="text-lg font-semibold text-gray-800 mb-3">Explorer Sidebar</h2>
            <div className="w-80">
              <TransactionsExplorerSidebar
                endpoints={endpointsOf(sampleTransactions)}
                selected={selected}
                onSelect={setSelected}
                title="API Endpoints"
              />
            </div>
          </div>
        </div>
      </div>
    );
  },
  parameters: {
    docs: {
      description: {
        story:
          "Side-by-side comparison of both sidebar components. This story is designed to help evaluate visual consistency, spacing, and design patterns between the filters and explorer sidebars. Both components should feel like part of the same design system.",
      },
    },
  },
};

export const EmptyStates: Story = {
  render: () => {
    return (
      <div className="p-6 bg-gray-50 min-h-screen">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Empty States Comparison</h1>
          <p className="text-gray-600">Compare how both sidebars handle empty states and minimal content.</p>
        </div>

        <div className="flex gap-6 items-start">
          {/* Filters Sidebar - No filters applied */}
          <div className="flex-shrink-0">
            <h2 className="text-lg font-semibold text-gray-800 mb-3">Filters (No Active Filters)</h2>
            <div className="w-80">
              <TransactionsFiltersSidebar
                filters={{}}
                onFiltersChange={fn()}
                onResetFilters={fn()}
                facets={deriveTransactionFacets(sampleTransactions)}
                title="Filters"
                showDefaultHeader={true}
              />
            </div>
          </div>

          {/* Explorer Sidebar - No transactions */}
          <div className="flex-shrink-0">
            <h2 className="text-lg font-semibold text-gray-800 mb-3">Explorer (No Data)</h2>
            <div className="w-80">
              <TransactionsExplorerSidebar endpoints={[]} onSelect={fn()} onToggleExpand={fn()} title="API Endpoints" />
            </div>
          </div>
        </div>
      </div>
    );
  },
  parameters: {
    docs: {
      description: {
        story:
          "Comparison of how both sidebars handle empty or minimal states. This helps ensure consistent UX patterns when there's no data to display.",
      },
    },
  },
};

export const HeaderStyling: Story = {
  render: () => {
    return (
      <div className="p-6 bg-gray-50 min-h-screen">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Header Styling Focus</h1>
          <p className="text-gray-600">
            Close examination of header styling consistency between both sidebar components.
          </p>
        </div>

        <div className="flex gap-6 items-start">
          {/* Filters with active count */}
          <div className="flex-shrink-0">
            <h2 className="text-lg font-semibold text-gray-800 mb-3">Filter Header (with count)</h2>
            <div className="w-80">
              <TransactionsFiltersSidebar
                filters={sampleFilters}
                onFiltersChange={fn()}
                onResetFilters={fn()}
                title="Transaction Filters"
                showDefaultHeader={true}
              />
            </div>
          </div>

          {/* Explorer with custom title */}
          <div className="flex-shrink-0">
            <h2 className="text-lg font-semibold text-gray-800 mb-3">Explorer Header</h2>
            <div className="w-80">
              <TransactionsExplorerSidebar
                endpoints={endpointsOf(sampleTransactions.slice(0, 15))}
                selected={usersApi}
                expandedNodes={new Set(["users-api"])}
                onSelect={fn()}
                onToggleExpand={fn()}
                title="Service Explorer"
              />
            </div>
          </div>
        </div>
      </div>
    );
  },
  parameters: {
    docs: {
      description: {
        story:
          "Focused comparison of header styling. Pay attention to typography, spacing, background colors, and border treatments to ensure visual consistency.",
      },
    },
  },
};
