import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { type ReactNode, useState } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AlertsPage } from "./AlertsPage";
import { sampleAlerts } from "./AlertsPage.samples";

// Only the list is mocked, so this test stays about the alerts. The client-side fallback hook it
// drives that list with is the real one, and so are the search field and the filters it puts in
// the list's slots: mocking them would hide whether this page wires them up at all. See
// Testing.mdx, What to mock.
vi.mock("@msqd/lydia/Elements/Transactions", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@msqd/lydia/Elements/Transactions")>()),
  TransactionsList: ({
    transactions,
    total,
    searchSlot,
    filtersSlot,
    className,
  }: {
    transactions: any[];
    total?: number;
    searchSlot?: ReactNode;
    filtersSlot?: ReactNode;
    className?: string;
  }) => (
    <div data-testid="transactions-list" className={className}>
      {searchSlot}
      {filtersSlot}
      <div>
        Transactions: {transactions.length} of {total}
      </div>
      {transactions.slice(0, 3).map((tx, i) => (
        <div key={i} data-testid={`transaction-${i}`}>
          {tx.url} - {tx.method} - {tx.status}
        </div>
      ))}
    </div>
  ),
}));

const searchField = () => screen.getByPlaceholderText("Search by endpoint, method, status...");

describe("AlertsPage", () => {
  it("renders the AlertsPage component", () => {
    const { container } = render(<AlertsPage alerts={sampleAlerts} />);
    expect(container).toMatchSnapshot();
  });

  it("displays the page title and description", () => {
    render(<AlertsPage alerts={sampleAlerts} />);
    expect(screen.getByText("Active & Recent Alerts")).toBeInTheDocument();
    expect(
      screen.getByText("Monitor and manage API observability alerts. Click on any alert to view related transactions."),
    ).toBeInTheDocument();
  });

  it("displays alert names and descriptions", () => {
    render(<AlertsPage alerts={sampleAlerts} />);
    expect(screen.getByText("Transaction Failure Rate High")).toBeInTheDocument();
    expect(
      screen.getByText("Transaction failure rate for /api/payments is 15.3% (threshold: 10%)"),
    ).toBeInTheDocument();
    expect(screen.getByText("Circuit Breaker Activated")).toBeInTheDocument();
    expect(
      screen.getByText("External payment service circuit breaker triggered (failure rate: 95%)"),
    ).toBeInTheDocument();
  });

  it("displays alert metadata (endpoints and transaction counts)", () => {
    render(<AlertsPage alerts={sampleAlerts} />);
    expect(screen.getByText("/api/payments")).toBeInTheDocument();
    expect(screen.getByText("142")).toBeInTheDocument();

    // Check for multiple instances of "transactions" text
    const transactionTexts = screen.getAllByText(/transactions/);
    expect(transactionTexts.length).toBeGreaterThan(0);
  });

  it("displays the correct alert statuses and severities", () => {
    render(<AlertsPage alerts={sampleAlerts} />);
    const firingAlerts = screen.getAllByText("firing");
    const expiredAlerts = screen.getAllByText("expired");
    const criticalAlerts = screen.getAllByText("critical");
    const warningAlerts = screen.getAllByText("warning");

    expect(firingAlerts.length).toBeGreaterThan(0);
    expect(expiredAlerts.length).toBeGreaterThan(0);
    expect(criticalAlerts.length).toBeGreaterThan(0);
    expect(warningAlerts.length).toBeGreaterThan(0);
  });

  it("opens drawer when alert is clicked", async () => {
    render(<AlertsPage alerts={sampleAlerts} />);

    // Initially, drawer should not be visible
    expect(screen.queryByText(/Transactions for:/)).not.toBeInTheDocument();

    // Click on the first alert
    const firstAlert = screen.getByText("Transaction Failure Rate High");
    fireEvent.click(firstAlert);

    // Drawer should now be visible with alert-specific title
    expect(screen.getByText("Transactions for: Transaction Failure Rate High")).toBeInTheDocument();
    expect(screen.getByText(/Showing 142 transactions related to this alert/)).toBeInTheDocument();
  });

  it("shows related transactions in drawer", async () => {
    render(<AlertsPage alerts={sampleAlerts} />);

    // Click on an alert to open drawer
    const alert = screen.getByText("Transaction Failure Rate High");
    fireEvent.click(alert);

    // Check that transactions list is rendered
    expect(screen.getByTestId("transactions-list")).toBeInTheDocument();
    // A page of rows, and the count only the caller can know: the drawer paginates 142 related
    // transactions rather than handing all of them to the list at once.
    expect(screen.getByText(/Transactions: 20 of 142/)).toBeInTheDocument();
  });

  it("closes drawer when close button is clicked", async () => {
    render(<AlertsPage alerts={sampleAlerts} />);

    // Open drawer
    const alert = screen.getByText("Transaction Failure Rate High");
    fireEvent.click(alert);

    // Drawer should be visible
    expect(screen.getByText("Transactions for: Transaction Failure Rate High")).toBeInTheDocument();

    // Close drawer (find close button)
    const closeButton = screen.getByLabelText("Close drawer");
    fireEvent.click(closeButton);

    // Drawer should be closed
    expect(screen.queryByText("Transactions for: Transaction Failure Rate High")).not.toBeInTheDocument();
  });

  it("displays last triggered times", () => {
    render(<AlertsPage alerts={sampleAlerts} />);
    expect(screen.getByText("2 minutes ago")).toBeInTheDocument();
    expect(screen.getByText("30 seconds ago")).toBeInTheDocument();
    expect(screen.getByText("3 hours ago")).toBeInTheDocument();
  });

  it("renders no count for an alert without transactions", () => {
    const alert = { ...sampleAlerts[0], transactionCount: 0, transactions: [] };
    render(<AlertsPage alerts={[alert]} />);
    expect(screen.queryByText("0")).not.toBeInTheDocument();
  });

  it("counts the transactions the drawer lists, not the alert's declared count", () => {
    const alert = {
      ...sampleAlerts[0],
      transactionCount: 999,
      transactions: sampleAlerts[0].transactions?.slice(0, 5),
    };
    render(<AlertsPage alerts={[alert]} />);
    fireEvent.click(screen.getByText(alert.name));
    expect(screen.getByText(/Showing 5 transactions related to this alert/)).toBeInTheDocument();
  });

  it("starts each alert with a clean list state", () => {
    render(<AlertsPage alerts={sampleAlerts} />);
    fireEvent.click(screen.getByText(sampleAlerts[0].name));
    fireEvent.change(searchField(), { target: { value: "payments" } });
    expect(searchField()).toHaveValue("payments");

    // Selected while the drawer is still open, so the list stays mounted across the switch.
    fireEvent.click(screen.getByText(sampleAlerts[1].name));
    expect(searchField()).toHaveValue("");
  });

  describe("controlled selection", () => {
    it("opens the drawer on the alert whose id is given", async () => {
      render(<AlertsPage alerts={sampleAlerts} selectedAlertId="1" />);
      expect(await screen.findByText("Transactions for: Transaction Failure Rate High")).toBeInTheDocument();
    });

    it.each([
      ["an unknown id", "nope"],
      ["null", null],
    ])("leaves the drawer closed for %s", (_label, id) => {
      render(<AlertsPage alerts={sampleAlerts} selectedAlertId={id} />);
      expect(screen.queryByText(/Transactions for:/)).not.toBeInTheDocument();
    });

    it("reports the clicked alert and leaves the selection to the caller", () => {
      const onSelectAlert = vi.fn();
      render(<AlertsPage alerts={sampleAlerts} selectedAlertId={null} onSelectAlert={onSelectAlert} />);

      fireEvent.click(screen.getByText("Transaction Failure Rate High"));

      expect(onSelectAlert).toHaveBeenCalledWith("1");
      expect(screen.queryByText(/Transactions for:/)).not.toBeInTheDocument();
    });

    it("reports null when the drawer closes", async () => {
      const onSelectAlert = vi.fn();
      render(<AlertsPage alerts={sampleAlerts} selectedAlertId="1" onSelectAlert={onSelectAlert} />);

      fireEvent.click(await screen.findByLabelText("Close drawer"));

      expect(onSelectAlert).toHaveBeenCalledWith(null);
      expect(screen.getByText("Transactions for: Transaction Failure Rate High")).toBeInTheDocument();
    });

    it("closes and stays closed when a router-style parent drops its parameter to undefined on close", async () => {
      // A missing optional route parameter is undefined: the parent maps it to null, which keeps the page
      // controlled from the first render.
      function Router() {
        const [param, setParam] = useState<string | undefined>(undefined);
        return (
          <AlertsPage
            alerts={sampleAlerts}
            selectedAlertId={param ?? null}
            onSelectAlert={(id) => setParam(id ?? undefined)}
          />
        );
      }
      render(<Router />);

      fireEvent.click(screen.getByText("Transaction Failure Rate High"));
      expect(await screen.findByText("Transactions for: Transaction Failure Rate High")).toBeInTheDocument();

      fireEvent.click(screen.getByLabelText("Close drawer"));

      await waitFor(() => expect(screen.queryByText(/Transactions for:/)).not.toBeInTheDocument());
    });

    it("closes when the prop drops to undefined without a close (router Back)", async () => {
      const { rerender } = render(<AlertsPage alerts={sampleAlerts} selectedAlertId="1" />);
      expect(await screen.findByText("Transactions for: Transaction Failure Rate High")).toBeInTheDocument();

      rerender(<AlertsPage alerts={sampleAlerts} selectedAlertId={undefined} />);

      await waitFor(() => expect(screen.queryByText(/Transactions for:/)).not.toBeInTheDocument());
    });

    it("does not show a click the caller ignored when the prop later changes", async () => {
      const { rerender } = render(<AlertsPage alerts={sampleAlerts} selectedAlertId={null} />);
      fireEvent.click(screen.getByText("Transaction Failure Rate High"));

      rerender(<AlertsPage alerts={sampleAlerts} selectedAlertId={undefined} />);

      expect(screen.queryByText(/Transactions for:/)).not.toBeInTheDocument();
    });

    describe("when the prop turns defined after an uncontrolled first render", () => {
      it("ignores it and warns once, naming the prop", async () => {
        const error = vi.spyOn(console, "error").mockImplementation(() => {});
        const { rerender } = render(<AlertsPage alerts={sampleAlerts} />);
        fireEvent.click(screen.getByText("Transaction Failure Rate High"));

        rerender(<AlertsPage alerts={sampleAlerts} selectedAlertId={null} />);
        rerender(<AlertsPage alerts={sampleAlerts} selectedAlertId="2" />);

        expect(await screen.findByText("Transactions for: Transaction Failure Rate High")).toBeInTheDocument();
        expect(error).toHaveBeenCalledTimes(1);
        expect(error).toHaveBeenCalledWith(expect.stringContaining("selectedAlertId"));
        error.mockRestore();
      });

      it("still follows the user", async () => {
        const error = vi.spyOn(console, "error").mockImplementation(() => {});
        const { rerender } = render(<AlertsPage alerts={sampleAlerts} />);
        rerender(<AlertsPage alerts={sampleAlerts} selectedAlertId={null} />);

        fireEvent.click(screen.getByText(sampleAlerts[1].name));

        expect(await screen.findByText(`Transactions for: ${sampleAlerts[1].name}`)).toBeInTheDocument();
        error.mockRestore();
      });
    });

    describe("rendered on the server", () => {
      it("renders a deep link without the drawer", () => {
        const html = renderToString(<AlertsPage alerts={sampleAlerts} selectedAlertId="1" />);

        expect(html).toContain("Transaction Failure Rate High");
        expect(html).not.toContain("Transactions for:");
      });

      it("opens the drawer once hydrated, with the focus inside", async () => {
        const page = <AlertsPage alerts={sampleAlerts} selectedAlertId="1" />;
        const container = document.body.appendChild(document.createElement("div"));
        container.innerHTML = renderToString(page);

        render(page, { container, hydrate: true });

        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).getByText("Transactions for: Transaction Failure Rate High")).toBeInTheDocument();
        await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement));
      });
    });

    it("stays uncontrolled, and still reports, when only the handler is given", () => {
      const onSelectAlert = vi.fn();
      render(<AlertsPage alerts={sampleAlerts} onSelectAlert={onSelectAlert} />);

      fireEvent.click(screen.getByText("Transaction Failure Rate High"));

      expect(onSelectAlert).toHaveBeenCalledWith("1");
      expect(screen.getByText("Transactions for: Transaction Failure Rate High")).toBeInTheDocument();
    });
  });
});
