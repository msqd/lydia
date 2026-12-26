import type { Filters } from "@msqd/lydia/Models/Filters";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";
import type { TransactionFilterName } from "./TransactionFiltersCard";
import { TransactionFiltersCard } from "./TransactionFiltersCard";

describe("TransactionFiltersCard", () => {
  it("renders the facets with their header", () => {
    const { container } = render(
      <TransactionFiltersCard
        filters={{} as Filters}
        onFiltersChange={vi.fn()}
        onResetFilters={vi.fn()}
        facets={{ method: [{ name: "GET", label: "GET", count: 543 }] }}
      />,
    );

    expect(container).toMatchSnapshot();
  });

  it("reads a status label such as 4xx as its class", () => {
    render(
      <TransactionFiltersCard
        filters={{ status: ["4xx"] } as Filters}
        onFiltersChange={vi.fn()}
        onResetFilters={vi.fn()}
        facets={{ status: [{ name: "4", label: "4xx", count: 3 }] }}
      />,
    );

    expect(screen.getByRole("checkbox", { name: /4xx/ })).toBeChecked();
  });
});

describe("TransactionFiltersCard facet choice", () => {
  const drawn = (props: Partial<ComponentProps<typeof TransactionFiltersCard>> = {}) => {
    const { container, unmount } = render(
      <TransactionFiltersCard filters={{}} onFiltersChange={vi.fn()} onResetFilters={vi.fn()} {...props} />,
    );
    const titles = [...container.querySelectorAll("h1,h2,h3,h4,h5,h6")]
      .map((heading) => heading.textContent)
      .filter((title) => title !== "Filters");
    unmount();
    return titles;
  };
  const choice = (value: unknown) => ({ visibleFacets: value as TransactionFilterName[] });
  const all = ["Time", "Endpoint", "Method", "Status", "Cache Status", "Flags", "Tags", "Performance Index"];

  it.each([
    ["time", "Time"],
    ["endpoint", "Endpoint"],
    ["method", "Method"],
    ["status", "Status"],
    ["cacheStatus", "Cache Status"],
    ["flags", "Flags"],
    ["tags", "Tags"],
    ["tpdex", "Performance Index"],
  ])("draws the facet named %s alone", (name, title) => {
    expect(drawn(choice([name]))).toEqual([title]);
  });

  it("keeps the card's order, whatever the order asked, and draws a facet once", () => {
    expect(drawn(choice(["tpdex", "method", "time", "method"]))).toEqual(["Time", "Method", "Performance Index"]);
  });

  it.each([undefined, null, "", "time", 3, {}])("draws them all for %j", (value) => {
    expect(drawn(choice(value))).toEqual(all);
  });

  it("ignores unknown, blank and wrong-type names", () => {
    expect(drawn(choice(["nope", "", null, 3, "method"]))).toEqual(["Method"]);
  });

  it.each([[[]], [["nope"]]])("draws none for %j", (value) => {
    expect(drawn(choice(value))).toEqual([]);
  });

  it("passes the time options to the time facet", () => {
    render(
      <TransactionFiltersCard
        filters={{ time: { preset: "custom" } }}
        onFiltersChange={vi.fn()}
        onResetFilters={vi.fn()}
        timePrecision="hour"
        timePresets={["1h"]}
      />,
    );

    expect(screen.getByRole("button", { name: "1 h" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "24 h" })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Start date and time")).toHaveAttribute("type", "datetime-local");
  });

  it("still counts and resets a filter whose facet is left out", () => {
    const onResetFilters = vi.fn();
    render(
      <TransactionFiltersCard
        filters={{ time: { preset: "24h" } }}
        onFiltersChange={vi.fn()}
        onResetFilters={onResetFilters}
        visibleFacets={["method"]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Reset all filters" }));
    expect(onResetFilters).toHaveBeenCalled();
  });
});

describe("TransactionFiltersCard, a long list of values", () => {
  it("caps each facet at 15, the ticked values first", () => {
    const endpoint = Array.from({ length: 40 }, (_, index) => ({ name: `service-${index + 1}` }));
    render(
      <TransactionFiltersCard
        filters={{ endpoint: ["service-30"] } as Filters}
        onFiltersChange={vi.fn()}
        onResetFilters={vi.fn()}
        facets={{ endpoint }}
        visibleFacets={["endpoint"]}
      />,
    );
    expect(screen.getAllByRole("checkbox")).toHaveLength(16);
    expect(screen.getAllByRole("checkbox")[0]).toHaveAccessibleName("service-30");
    expect(screen.getByRole("button", { name: "Show 15 more (24 remaining) in Endpoint" })).toBeInTheDocument();
  });
});
