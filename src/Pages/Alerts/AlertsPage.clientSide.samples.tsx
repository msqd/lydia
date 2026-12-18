import {
  TransactionsListFilters,
  TransactionsListHeader,
  useClientSideTransactions,
} from "@msqd/lydia/Elements/Transactions";
import type { Transaction } from "@msqd/lydia/Models/Transactions/types";
import { useEffect, useState } from "react";
import { type Alert, AlertsPage } from "./AlertsPage";
import { sampleAlertTransactions } from "./AlertsPage.samples";

const noTransactions: Transaction[] = [];

export interface ClientSideAlertsPageProps {
  alerts: Alert[];
  /** The transactions of each alert by id: this stands in for what a server would return. */
  transactionsByAlert?: Record<string, Transaction[]>;
  /** The alert opened at first render. */
  initialAlertId?: string | null;
  className?: string;
}

function AlertWithTransactions({
  alerts,
  alertId,
  transactions,
  onSelectAlert,
  className,
}: {
  className?: string;
  alerts: Alert[];
  alertId: string | null;
  transactions: Transaction[];
  onSelectAlert: (alertId: string | null) => void;
}) {
  const { facets, onFiltersChange, onSearchChange, ...list } = useClientSideTransactions(transactions);
  const [filtersOpen, setFiltersOpen] = useState(false);
  // Search, filters and page start clean for each alert; the search field keeps its own text, so it is keyed too.
  const { onResetFilters } = list;
  useEffect(() => onResetFilters(), [alertId, onResetFilters]);
  return (
    <AlertsPage
      {...list}
      alerts={alerts}
      selectedAlertId={alertId}
      onSelectAlert={onSelectAlert}
      className={className}
      searchSlot={<TransactionsListHeader key={alertId} search={list.search} onSearchChange={onSearchChange} />}
      filtersSlot={
        <TransactionsListFilters
          open={filtersOpen}
          onOpenChange={setFiltersOpen}
          filters={list.filters}
          onFiltersChange={onFiltersChange}
          onResetFilters={list.onResetFilters}
          facets={facets}
        />
      }
    />
  );
}

/**
 * Drives `AlertsPage` the way a consumer backed by a server would, with everything in memory: the
 * selected alert's transactions, search, filters and pagination come from the client-side hook. For
 * stories and tests; a real consumer fetches a page of results when an alert opens.
 */
export function ClientSideAlertsPage({
  alerts,
  transactionsByAlert = sampleAlertTransactions,
  initialAlertId = null,
  className,
}: ClientSideAlertsPageProps) {
  const [alertId, setAlertId] = useState<string | null>(initialAlertId);
  return (
    <AlertWithTransactions
      alerts={alerts}
      alertId={alertId}
      transactions={(alertId !== null && transactionsByAlert[alertId]) || noTransactions}
      onSelectAlert={setAlertId}
      className={className}
    />
  );
}
