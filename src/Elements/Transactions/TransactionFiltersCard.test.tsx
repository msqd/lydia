import type { Filters } from "@msqd/lydia/Models/Filters";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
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
