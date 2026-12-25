import { useClientSideTransactions } from "@msqd/lydia/Elements/Transactions";
import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AlertsPage } from "./AlertsPage";
import { sampleAlerts, sampleAlertTransactions } from "./AlertsPage.samples";

const alert = sampleAlerts[0];
const transactions = sampleAlertTransactions[alert.id]!;

function SpreadAlertsPage() {
  return <AlertsPage {...useClientSideTransactions(transactions)} alerts={sampleAlerts} selectedAlertId={alert.id} />;
}

describe("AlertsPage given the result of useClientSideTransactions", () => {
  afterEach(() => vi.restoreAllMocks());

  it("keeps what only the hook returns off the page's DOM and out of React's warnings", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { baseElement } = render(<SpreadAlertsPage />);

    expect(baseElement.querySelector("[facets], [onfilterschange], [onsearchchange]")).toBeNull();
    expect(error).not.toHaveBeenCalled();
  });
});
