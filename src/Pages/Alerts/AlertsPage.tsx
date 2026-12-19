import { ClockIcon, ExclamationTriangleIcon, InformationCircleIcon, XCircleIcon } from "@heroicons/react/24/outline";
import { Badge, H2, P, Section } from "@msqd/lydia/Components";
import type { BadgeColor } from "@msqd/lydia/Components/Badges/Badge";
import { Drawer } from "@msqd/lydia/Components/Dialog";
import { useSelection } from "@msqd/lydia/Components/Utilities/useSelection";
import {
  type ClientSideOnlyProps,
  TransactionsList,
  type TransactionsListDataProps,
} from "@msqd/lydia/Elements/Transactions";
import type { Transaction } from "@msqd/lydia/Models/Transactions/types";
import type { ComponentProps } from "react";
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
  /**
   * @deprecated No longer read: the page does not hold the alert's transactions. Fetch them when
   * `onSelectAlert` reports the alert and pass the page of results as `AlertsPage`'s `transactions`.
   */
  transactions?: Transaction[];
}

// Hoisted so the list sees a stable array for as long as nothing is given.
const noTransactions: Transaction[] = [];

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

export interface AlertsPageProps extends ComponentProps<"div">, TransactionsListDataProps, ClientSideOnlyProps {
  alerts: Alert[];
  /**
   * The transactions of the selected alert, exactly as the drawer's list shows them: the page does
   * not filter, search or paginate them. The list props (`page`, `total`, `onPageChange`, `filters`,
   * `searchSlot`, ...) describe them.
   */
  transactions?: Transaction[];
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

export function AlertsPage({
  alerts,
  transactions = noTransactions,
  selectedAlertId,
  onSelectAlert,
  searchSlot,
  filtersSlot,
  filters,
  onResetFilters,
  search,
  page,
  total,
  pageCount,
  itemsPerPage,
  onPageChange,
  favorites,
  onFavoriteChange,
  isLoading,
  className,
  // Accepted so that `useClientSideTransactions`'s result spreads onto the page, and kept off the div.
  facets: _facets,
  onFiltersChange: _onFiltersChange,
  onSearchChange: _onSearchChange,
  ...props
}: AlertsPageProps) {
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
              <div key={alert.id} className="relative px-4 py-2.5 hover:bg-gray-50 cursor-pointer transition-colors">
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
                        <h3 className="text-sm font-medium text-gray-900 min-w-0">
                          {/* The button's `after` covers the whole row, so a click anywhere on it opens the alert. */}
                          <button
                            type="button"
                            onClick={() => handleAlertClick(alert)}
                            className="block max-w-full truncate text-left after:absolute after:inset-0"
                          >
                            {alert.name}
                          </button>
                        </h3>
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
            ? `Showing ${total ?? transactions.length} transactions related to this alert from ${selectedAlert.affectedEndpoint || "various endpoints"}`
            : "Related transaction details"
        }
        size="lg"
        position="right"
        backdrop={true}
      >
        {selectedAlert && (
          <div className="h-full">
            <TransactionsList
              transactions={transactions}
              searchSlot={searchSlot}
              filtersSlot={filtersSlot}
              filters={filters}
              onResetFilters={onResetFilters}
              search={search}
              page={page}
              total={total}
              pageCount={pageCount}
              itemsPerPage={itemsPerPage}
              onPageChange={onPageChange}
              favorites={favorites}
              onFavoriteChange={onFavoriteChange}
              isLoading={isLoading}
              className="h-full"
            />
          </div>
        )}
      </Drawer>
    </div>
  );
}
