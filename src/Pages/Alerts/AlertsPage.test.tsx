import { ExclamationTriangleIcon, InformationCircleIcon, XCircleIcon } from "@heroicons/react/24/outline";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type ReactNode, useState } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { type Alert, AlertsPage } from "./AlertsPage";
import { ClientSideAlertsPage } from "./AlertsPage.clientSide.samples";
import { sampleAlerts, sampleAlertTransactions } from "./AlertsPage.samples";

// Only the list is mocked, so this test stays about the alerts. The tests of a whole browse drive
// the page through `ClientSideAlertsPage`, the in-memory stand-in for a server, whose real search
// field and filters sit in the list's slots; the ones about what the page passes through render
// `AlertsPage` directly. See Testing.mdx, What to mock.
vi.mock("@msqd/lydia/Elements/Transactions", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@msqd/lydia/Elements/Transactions")>()),
  TransactionsList: ({
    columnsFrom,
    transactions,
    total,
    page,
    isLoading,
    searchSlot,
    filtersSlot,
    className,
  }: {
    columnsFrom?: object;
    transactions: any[];
    total?: number;
    page?: number;
    isLoading?: boolean;
    searchSlot?: ReactNode;
    filtersSlot?: ReactNode;
    className?: string;
  }) => (
    <div data-testid="transactions-list" data-columns-from={JSON.stringify(columnsFrom)} className={className}>
      {searchSlot}
      {filtersSlot}
      <div>
        Transactions: {transactions.length} of {total}
      </div>
      <div>
        Page {page ?? "none"}, {isLoading ? "loading" : "loaded"}
      </div>
      {transactions.slice(0, 3).map((tx, i) => (
        <div key={tx.id} data-testid={`transaction-${i}`}>
          {tx.url} - {tx.httpRequestMethod} - {tx.status}
        </div>
      ))}
    </div>
  ),
}));

const searchField = () => screen.getByPlaceholderText("Search by endpoint, method, status...");

/** The row of an alert: the positioned box its button stretches over. */
const rowOf = (name: string) => screen.getByRole("heading", { level: 3, name }).closest<HTMLElement>(".relative")!;

const firstAlertWith = <K extends "severity" | "status">(key: K, value: Alert[K]) =>
  sampleAlerts.find((alert) => alert[key] === value)!;

const badgeColors = {
  danger: ["bg-danger-50", "text-danger-700", "ring-danger-600/20"],
  warning: ["bg-warning-50", "text-warning-700", "ring-warning-600/20"],
  blue: ["bg-blue-50", "text-blue-700", "ring-blue-600/20"],
  default: ["bg-gray-50", "text-gray-700", "ring-gray-600/20"],
};

describe("AlertsPage", () => {
  it("passes the columns per width to the list of the selected alert", async () => {
    render(<AlertsPage alerts={sampleAlerts} selectedAlertId={sampleAlerts[0].id} columnsFrom={{ date: 640 }} />);

    expect(await screen.findByTestId("transactions-list")).toHaveAttribute("data-columns-from", '{"date":640}');
  });

  it("lays out an alert row", () => {
    render(<AlertsPage alerts={sampleAlerts} />);
    expect(rowOf(sampleAlerts[0].name)).toMatchSnapshot();
  });

  it("displays the page title and description", () => {
    render(<AlertsPage alerts={sampleAlerts} />);
    expect(screen.getByRole("heading", { level: 2, name: "Active & Recent Alerts" })).toBeInTheDocument();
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

  it("heads each alert with its name", () => {
    render(<AlertsPage alerts={sampleAlerts} />);
    expect(screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual(
      sampleAlerts.map((alert) => alert.name),
    );
  });

  it.each([
    ["critical", XCircleIcon, "text-danger-500", badgeColors.danger],
    ["warning", ExclamationTriangleIcon, "text-warning-500", badgeColors.warning],
    ["info", InformationCircleIcon, "text-info-500", badgeColors.blue],
  ] as const)("marks a %s alert with its icon and colours", (severity, Icon, iconColor, classes) => {
    const expected = render(<Icon />).container.querySelector("svg")!.innerHTML;
    render(<AlertsPage alerts={sampleAlerts} />);
    const row = rowOf(firstAlertWith("severity", severity).name);
    // The severity icon comes first in the row, and has no role or name to query.
    const icon = row.querySelector("svg")!;

    expect(icon.innerHTML).toBe(expected);
    expect(icon).toHaveClass(iconColor);
    expect(within(row).getByText(severity)).toHaveClass(...classes);
  });

  it.each([
    ["firing", badgeColors.danger],
    ["expired", badgeColors.warning],
    ["archived", badgeColors.blue],
    ["ignored", badgeColors.default],
  ] as const)("colours the %s status badge", (status, classes) => {
    render(<AlertsPage alerts={sampleAlerts} />);

    expect(within(rowOf(firstAlertWith("status", status).name)).getByText(status)).toHaveClass(...classes);
  });

  it("opens an alert from anywhere on its row", () => {
    render(<AlertsPage alerts={sampleAlerts} />);

    expect(screen.getByRole("button", { name: sampleAlerts[0].name })).toHaveClass("after:absolute", "after:inset-0");
  });

  it("passes className and data attributes to its root", () => {
    const { container } = render(<AlertsPage alerts={sampleAlerts} className="custom-class" data-origin="test" />);

    expect(container.firstChild).toHaveClass("custom-class");
    expect(container.firstChild).toHaveAttribute("data-origin", "test");
  });

  it("displays alert metadata (endpoints and transaction counts)", () => {
    render(<AlertsPage alerts={sampleAlerts} />);
    expect(screen.getByText("/api/payments")).toBeInTheDocument();
    expect(screen.getByText((_, element) => element?.textContent === "142 tx")).toBeInTheDocument();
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
    render(<ClientSideAlertsPage alerts={sampleAlerts} />);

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
    render(<ClientSideAlertsPage alerts={sampleAlerts} />);

    // Click on an alert to open drawer
    const alert = screen.getByText("Transaction Failure Rate High");
    fireEvent.click(alert);

    // Check that transactions list is rendered
    expect(screen.getByTestId("transactions-list")).toBeInTheDocument();
    // A page of rows, and the count only the caller can know: the drawer paginates 142 related
    // transactions rather than handing all of them to the list at once.
    expect(screen.getByText(/Transactions: 20 of 142/)).toBeInTheDocument();
  });

  it("opens an alert from the keyboard", async () => {
    const user = userEvent.setup();
    render(<ClientSideAlertsPage alerts={sampleAlerts} />);

    await user.tab();
    expect(screen.getByRole("button", { name: sampleAlerts[0].name })).toHaveFocus();
    await user.keyboard("{Enter}");

    expect(await screen.findByText(`Transactions for: ${sampleAlerts[0].name}`)).toBeInTheDocument();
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
    const alert = { ...sampleAlerts[0], transactionCount: 0 };
    render(<AlertsPage alerts={[alert]} />);
    expect(screen.queryByText("0")).not.toBeInTheDocument();
  });

  describe("server-backed data", () => {
    const [alert] = sampleAlerts;
    const transactions = sampleAlertTransactions[alert.id]!;

    it("lists the transactions given as given: it neither slices nor filters them", async () => {
      render(<AlertsPage alerts={sampleAlerts} selectedAlertId={alert.id} transactions={transactions} />);
      await screen.findByText(/Showing/);
      expect(screen.getByText(`Transactions: ${transactions.length} of`)).toBeInTheDocument();
    });

    it("counts the drawer's transactions by the total the caller gives, else by those it received", async () => {
      const { rerender } = render(
        <AlertsPage alerts={sampleAlerts} selectedAlertId={alert.id} transactions={transactions.slice(0, 5)} />,
      );
      expect(await screen.findByText(/Showing 5 transactions related to this alert/)).toBeInTheDocument();

      rerender(
        <AlertsPage
          alerts={sampleAlerts}
          selectedAlertId={alert.id}
          transactions={transactions.slice(0, 5)}
          total={999}
        />,
      );
      expect(screen.getByText(/Showing 999 transactions related to this alert/)).toBeInTheDocument();
    });

    it("passes the list props through", async () => {
      render(
        <AlertsPage
          alerts={sampleAlerts}
          selectedAlertId={alert.id}
          transactions={transactions.slice(0, 5)}
          total={142}
          page={4}
          isLoading
          searchSlot={<p>a search field</p>}
          filtersSlot={<p>some filters</p>}
        />,
      );
      expect(await screen.findByText("Transactions: 5 of 142")).toBeInTheDocument();
      expect(screen.getByText("Page 4, loading")).toBeInTheDocument();
      expect(screen.getByText("a search field")).toBeInTheDocument();
      expect(screen.getByText("some filters")).toBeInTheDocument();
    });

    it("reads nothing from the deprecated alert.transactions", async () => {
      const withOwn = { ...alert, transactions: transactions.slice(0, 3) };
      render(<AlertsPage alerts={[withOwn]} selectedAlertId={alert.id} />);
      expect(await screen.findByText(/Showing 0 transactions related to this alert/)).toBeInTheDocument();
    });
  });

  it("starts each alert with a clean list state", () => {
    render(<ClientSideAlertsPage alerts={sampleAlerts} />);
    fireEvent.click(screen.getByText(sampleAlerts[0].name));
    fireEvent.change(searchField(), { target: { value: "payments" } });
    expect(searchField()).toHaveValue("payments");

    // Selected while the drawer is still open, so the list stays mounted across the switch.
    fireEvent.click(screen.getByText(sampleAlerts[1].name));
    expect(searchField()).toHaveValue("");
  });

  it("lists the unfiltered transactions of each alert it switches to", async () => {
    const user = userEvent.setup();
    const count = () => screen.getByText(/Transactions: \d+ of \d+/).textContent;
    render(<ClientSideAlertsPage alerts={sampleAlerts} />);
    await user.click(screen.getByText(sampleAlerts[0].name));
    await user.click(screen.getByRole("button", { name: "Show filters sidebar" }));
    const unfiltered = count();

    await user.click(screen.getAllByRole("checkbox")[0]!);
    expect(count()).not.toBe(unfiltered);

    await user.click(screen.getByText(sampleAlerts[1].name));
    await user.click(screen.getByText(sampleAlerts[0].name));
    expect(count()).toBe(unfiltered);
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
