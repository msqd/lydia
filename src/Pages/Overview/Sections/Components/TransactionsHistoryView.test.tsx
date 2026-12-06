import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { sampleEndpointHealth } from "../HistorySection.samples";
import { TransactionsHistoryView } from "./TransactionsHistoryView";
import { ERROR_RATE_THRESHOLDS, endpointHealth } from "./endpointHealth";

// ECharts renders to a canvas jsdom does not provide. See Testing.mdx, What to mock.
vi.mock("@msqd/lydia/Components/Charts", () => ({ TransactionsChart: () => <div data-testid="transactions-chart" /> }));

const renderCard = (errorRate: number, { count = 1000, tpdex = 85 } = {}) => {
  const { name, data } = sampleEndpointHealth("api", { count, errorRate, tpdex });
  return render(<TransactionsHistoryView title={name} data={data} />);
};

describe("endpointHealth", () => {
  it.each([
    [0, 0, "no-traffic"],
    [1000, 0, "healthy"],
    [1000, 0.0099, "healthy"],
    [1000, 0.01, "degraded"],
    [1000, 0.1, "degraded"],
    [1000, 0.1001, "unhealthy"],
    [1000, 1, "unhealthy"],
  ] as const)("reads %i requests at an error rate of %f as %s", (count, rate, expected) => {
    expect(endpointHealth({ count, errors: { count: 0, rate } })).toBe(expected);
  });

  it("keeps the thresholds in one constant, as fractions", () => {
    expect(ERROR_RATE_THRESHOLDS).toEqual({ degraded: 0.01, unhealthy: 0.1 });
  });
});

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
});
