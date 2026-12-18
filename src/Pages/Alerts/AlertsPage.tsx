import { ClockIcon, ExclamationTriangleIcon, InformationCircleIcon, XCircleIcon } from "@heroicons/react/24/outline";
import { Badge, H2, P, Section } from "@msqd/lydia/Components";
import type { BadgeColor } from "@msqd/lydia/Components/Badges/Badge";
import { Drawer } from "@msqd/lydia/Components/Dialog";
import { useSelection } from "@msqd/lydia/Components/Utilities/useSelection";
import {
  TransactionsList,
  TransactionsListFilters,
  TransactionsListHeader,
  useClientSideTransactions,
} from "@msqd/lydia/Elements/Transactions";
import type { Transaction } from "@msqd/lydia/Models/Transactions/types";
import type { ComponentProps } from "react";
import { useState } from "react";
import { twMerge } from "tailwind-merge";

export interface Alert {
  id: string;
  name: string;
  description: string;
  status: "firing" | "expired" | "archived" | "ignored";
  severity: "critical" | "warning" | "info";
  lastTriggered: string;
  affectedEndpoint?: string;
  transactionCount?: number;
  /** Transactions related to this alert, shown in the drawer when the alert is selected. */
  transactions?: Transaction[];
}

// Hoisted so the hook below sees a stable array: a fresh literal each render would defeat its memo.
const noTransactions: Transaction[] = [];

// An alert carries its own transactions, so there is no backend to filter them: this is a consumer
// of the client-side fallback rather than of a server. Keyed by alert at the call site, so search,
// filters and page start clean for each alert.
function AlertTransactions({ transactions }: { transactions: Transaction[] }) {
  const { facets, onFiltersChange, onSearchChange, ...relatedTransactions } = useClientSideTransactions(transactions);
  const [filtersOpen, setFiltersOpen] = useState(false);
  return (
    <TransactionsList
      {...relatedTransactions}
      searchSlot={<TransactionsListHeader search={relatedTransactions.search} onSearchChange={onSearchChange} />}
      filtersSlot={
        <TransactionsListFilters
          open={filtersOpen}
          onOpenChange={setFiltersOpen}
          filters={relatedTransactions.filters}
          onFiltersChange={onFiltersChange}
          onResetFilters={relatedTransactions.onResetFilters}
          facets={facets}
        />
      }
      className="h-full"
    />
  );
}

const statusColors: Record<Alert["status"], BadgeColor> = {
  firing: "danger",
  expired: "warning",
  archived: "blue",
  ignored: "default",
} as const;

const severityColors: Record<Alert["severity"], BadgeColor> = {
  critical: "danger",
  warning: "warning",
  info: "blue",
} as const;

const severityIcons = {
  critical: XCircleIcon,
  warning: ExclamationTriangleIcon,
  info: InformationCircleIcon,
};

export interface AlertsPageProps extends ComponentProps<"div"> {
  alerts: Alert[];
  /**
   * The id of the alert shown in the drawer. The mode is fixed at the first render: given (even `null`)
   * the page is controlled for its whole life, and `undefined` or `null` afterwards both mean no selection;
   * omitted, the page keeps the selection itself and ignores later values (with a development-only
   * `console.error` the first time). An id unknown to `alerts` leaves the drawer closed.
   *
   * From a router, pass `null`, not `undefined`, for no selection (`param ?? null`): a value that arrives
   * after the first render (the Next.js Pages Router before `isReady`) is ignored, with that warning.
   */
  selectedAlertId?: string | null;
  /** Called with the id of the alert the user opens, or `null` when the drawer closes, in both modes. */
  onSelectAlert?: (alertId: string | null) => void;
}

export function AlertsPage({ alerts, selectedAlertId, onSelectAlert, className, ...props }: AlertsPageProps) {
  const [alertId, setOwnAlertId] = useSelection(selectedAlertId, "selectedAlertId");
  const selectedAlert = alertId === null ? null : (alerts.find((alert) => alert.id === alertId) ?? null);
  const isDrawerOpen = selectedAlert !== null;

  const selectAlert = (id: string | null) => {
    setOwnAlertId(id);
    onSelectAlert?.(id);
  };

  const handleAlertClick = (alert: Alert) => selectAlert(alert.id);

  const handleCloseDrawer = () => selectAlert(null);

  return (
    <div className={twMerge("space-y-6", className)} {...props}>
      {/* Page Header */}
      <Section>
        <H2>Active & Recent Alerts</H2>
        <P className="text-gray-500 mt-2">
          Monitor and manage API observability alerts. Click on any alert to view related transactions.
        </P>
      </Section>

      {/* Compact Alerts List */}
      <div className="bg-white rounded-lg shadow">
        <div className="divide-y divide-gray-200">
          {alerts.map((alert) => {
            const SeverityIcon = severityIcons[alert.severity];

            return (
              <div
                key={alert.id}
                onClick={() => handleAlertClick(alert)}
                className="px-4 py-2.5 hover:bg-gray-50 cursor-pointer transition-colors"
              >
                <div className="flex items-center space-x-3">
                  <div className="flex-shrink-0">
                    <SeverityIcon
                      className={twMerge(
                        "h-4 w-4",
                        alert.severity === "critical" && "text-danger-500",
                        alert.severity === "warning" && "text-warning-500",
                        alert.severity === "info" && "text-info-500",
                      )}
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2 min-w-0 flex-1">
                        <h3 className="text-sm font-medium text-gray-900 truncate">{alert.name}</h3>
                        <Badge color={severityColors[alert.severity]} className="flex-shrink-0 text-xs">
                          {alert.severity}
                        </Badge>
                        <Badge color={statusColors[alert.status]} className="flex-shrink-0 text-xs">
                          {alert.status}
                        </Badge>
                      </div>

                      <div className="flex items-center space-x-3 text-xs text-gray-500 flex-shrink-0">
                        <div className="flex items-center space-x-1">
                          <ClockIcon className="h-3 w-3" />
                          <span>{alert.lastTriggered}</span>
                        </div>
                        {alert.affectedEndpoint && (
                          <span className="font-mono bg-gray-100 text-gray-700 px-1.5 py-0.5 rounded text-xs">
                            {alert.affectedEndpoint}
                          </span>
                        )}
                        {alert.transactionCount ? (
                          <span>
                            <span className="font-medium">{alert.transactionCount}</span> tx
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <p className="text-xs text-gray-600 mt-1 line-clamp-1">{alert.description}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Transactions Drawer */}
      <Drawer
        isOpen={isDrawerOpen}
        onClose={handleCloseDrawer}
        title={selectedAlert ? `Transactions for: ${selectedAlert.name}` : "Alert Transactions"}
        description={
          selectedAlert
            ? `Showing ${(selectedAlert.transactions ?? noTransactions).length} transactions related to this alert from ${selectedAlert.affectedEndpoint || "various endpoints"}`
            : "Related transaction details"
        }
        size="lg"
        position="right"
        backdrop={true}
      >
        {selectedAlert && (
          <div className="h-full">
            <AlertTransactions key={selectedAlert.id} transactions={selectedAlert.transactions ?? noTransactions} />
          </div>
        )}
      </Drawer>
    </div>
  );
}
