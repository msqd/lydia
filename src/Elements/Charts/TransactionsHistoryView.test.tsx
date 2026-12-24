import { formatPercent } from "@msqd/lydia/Models/Formatting";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TransactionsHistoryView } from "./TransactionsHistoryView";
import { sampleAggregate, sampleEndpointHealth, sampleEndpointsByHealth } from "./TransactionsHistoryView.samples";

// The snapshot holds formatted text: pin its locale, whatever the machine's.
vi.mock("@msqd/lydia/Models/Formatting", async (importOriginal) => {
  const { pinFormattingLocale } = await import("@msqd/lydia/Models/Formatting.test-utils");
  return pinFormattingLocale(await importOriginal<typeof import("@msqd/lydia/Models/Formatting")>(), "en-US");
});

// ECharts renders to a canvas jsdom does not provide. See Testing.mdx, What to mock.
vi.mock("./TransactionsChart", () => ({ TransactionsChart: () => <div data-testid="transactions-chart" /> }));

const renderCard = (errorRate: number, { count = 10000, tpdex = 85 } = {}) => {
  const { name, data } = sampleEndpointHealth("api", { count, errorRate, tpdex });
  return render(<TransactionsHistoryView title={name} data={data} />);
};

/** The value the description list gives for a label, read through the `term` and `definition` roles. */
const figureFor = (label: string) => {
  const labelled = screen.getAllByRole("term").find((element) => element.textContent === label);
  return within(labelled?.parentElement as HTMLElement).getByRole("definition");
};

describe("TransactionsHistoryView", () => {
  it.each([
    [0, "Healthy", "badge-success"],
    [0.01, "Degraded", "badge-warning"],
    [0.1, "Degraded", "badge-warning"],
    [1, "Unhealthy", "badge-danger"],
  ])("leads with the health of a %f error rate: %s", (rate, label, testId) => {
    renderCard(rate);

    expect(screen.getByText(label).closest("[data-testid]")).toHaveAttribute("data-testid", testId);
  });

  it("states the health in text and with an icon, not by colour alone", () => {
    renderCard(1);

    const badge = screen.getByText("Unhealthy");
    expect(badge.querySelector("svg[aria-hidden='true']")).toBeInTheDocument();
  });

  it("never renders an endpoint at 100% errors as healthy, whatever its TPDEX", () => {
    renderCard(1, { tpdex: 100 });

    expect(screen.queryByText("Healthy")).not.toBeInTheDocument();
    expect(screen.getByText("Unhealthy")).toBeInTheDocument();
  });

  it("keeps TPDEX as a captioned secondary figure whose tooltip says what it means", () => {
    renderCard(0, { tpdex: 92 });

    expect(screen.getByText("Speed (TPDEX)")).toHaveAttribute("title", expect.stringContaining("how fast"));
    expect(screen.getByRole("img", { name: /TPDEX/ })).toBeInTheDocument();
  });

  it("says there is no traffic, with no TPDEX to read", () => {
    renderCard(0, { count: 0, tpdex: 0 });

    expect(screen.getByText("No traffic")).toBeInTheDocument();
    expect(screen.queryByText("Healthy")).not.toBeInTheDocument();
    expect(screen.queryByText("Speed (TPDEX)")).not.toBeInTheDocument();
    expect(screen.queryByRole("img", { name: /TPDEX/ })).not.toBeInTheDocument();
  });

  it("prints n/a, not a measured zero, for the errors and the duration with no traffic", () => {
    renderCard(0, { count: 0, tpdex: 0 });

    expect(figureFor("Errors")).toHaveTextContent("n/a");
    expect(figureFor("Mean duration")).toHaveTextContent("n/a");
    expect(screen.queryByText(formatPercent(0))).not.toBeInTheDocument();
  });

  it("gives each value with its label, in a description list", () => {
    const { container } = renderCard(0);

    expect(container.querySelector("dl")).toBeInTheDocument();
    expect(screen.getAllByRole("term").map((element) => element.textContent)).toEqual(["Mean duration", "Errors"]);
    expect(figureFor("Mean duration")).toHaveTextContent("250 ms");
    expect(figureFor("Errors")).toHaveTextContent(formatPercent(0));
  });

  it("does not take errors reported without a request for no traffic", () => {
    const { data } = sampleEndpointHealth("api", { count: 0, errorRate: 0, tpdex: 0 });
    render(<TransactionsHistoryView title="api" data={{ ...data, errors: { count: 3, rate: 0 } }} />);

    expect(screen.getByText("Unhealthy")).toBeInTheDocument();
    expect(screen.queryByText("No traffic")).not.toBeInTheDocument();
  });

  it.each([
    [0.0099, "Healthy", 0.009],
    [0.01, "Degraded", 0.01],
    [0.1, "Degraded", 0.1],
    [0.1001, "Unhealthy", 0.101],
    [0.1999, "Unhealthy", 0.2],
    [0.07, "Degraded", 0.07],
    [1, "Unhealthy", 1.0],
  ])("reads an error rate of %f as %s, printed as %s", (rate, label, printed) => {
    renderCard(rate);

    expect(screen.getByText(label)).toBeInTheDocument();
    expect(figureFor("Errors")).toHaveTextContent(formatPercent(printed));
  });

  it("is not thrown off by floating-point noise in the rate", () => {
    const { data } = sampleEndpointHealth("api", { count: 10000, errorRate: 0.3, tpdex: 85 });
    render(<TransactionsHistoryView title="api" data={{ ...data, errors: { count: 3000, rate: 0.1 + 0.2 } }} />);

    expect(figureFor("Errors")).toHaveTextContent(formatPercent(0.3));
  });

  it.each([
    [0.1 + 0.2 - 0.2, "Degraded", 0.1],
    [0.11 - 0.1, "Degraded", 0.01],
  ])("reads the noisy rate %f as %s, printed as %s", (rate, label, printed) => {
    renderCard(rate);

    expect(screen.getByText(label)).toBeInTheDocument();
    expect(figureFor("Errors")).toHaveTextContent(formatPercent(printed));
  });

  it("wraps a long title instead of pushing the badge out of the card", () => {
    renderCard(1);

    expect(screen.getByRole("heading", { name: "api" })).toHaveClass("min-w-0", "break-words");
    expect(screen.getByText("Unhealthy").className).toContain("shrink-0");
  });

  describe("states", () => {
    it.each([
      ...sampleEndpointsByHealth.map(({ name, data }) => [name, data] as const),
      ["Transactions", sampleAggregate(sampleEndpointsByHealth)] as const,
    ])("renders %s", (name, data) => {
      const { container } = render(<TransactionsHistoryView title={name} data={data} />);

      expect(container).toMatchSnapshot();
    });
  });
});
