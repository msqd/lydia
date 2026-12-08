import { TransactionsChart as DeprecatedTransactionsChart, SummaryRateChart } from "@msqd/lydia/Components/Charts";
import { SummaryPerformancesChart, TransactionsChart } from "@msqd/lydia/Elements/Charts";
import type { ReactElement } from "react";

const point = { value: 1, datetime: "2025-01-01T00:00:00Z" };
const transactions = [{ datetime: "2025-01-01T00:00:00Z", count: 10, errors: 1, cached: 2 }];

export const charts: Record<string, ReactElement> = {
  TransactionsChart: <TransactionsChart data={transactions} />,
  DeprecatedTransactionsChart: <DeprecatedTransactionsChart data={transactions} />,
  SummaryRateChart: <SummaryRateChart data={[point]} />,
  SummaryPerformancesChart: <SummaryPerformancesChart data={[point]} />,
};
