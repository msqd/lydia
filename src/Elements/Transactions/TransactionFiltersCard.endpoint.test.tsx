import { useClientSideTransactions } from "@msqd/lydia/Elements/Transactions";
import type { Filters } from "@msqd/lydia/Models/Filters";
import type { TransactionFacets } from "@msqd/lydia/Models/Transactions/facets";
import type { Transaction } from "@msqd/lydia/Models/Transactions/types";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { TransactionsFiltersSidebar } from "./TransactionsFiltersSidebar";

const transaction = (url: string): Transaction => ({
  id: url,
  url,
  httpRequestMethod: "GET",
  timestamp: "2025-05-20T10:30:00",
});

const transactions = ["/a?x=1", "/a?x=2", "/a", "/b"].map(transaction);

function Wired({ saved, facets }: { saved: Filters; facets?: TransactionFacets }) {
  const list = useClientSideTransactions(transactions, { initialFilters: saved });

  return (
    <>
      <output aria-label="kept">{list.transactions.map(({ url }) => url).join(" ")}</output>
      <output aria-label="saved">{JSON.stringify(list.filters.endpoint ?? null)}</output>
      <TransactionsFiltersSidebar
        filters={list.filters}
        onFiltersChange={list.onFiltersChange}
        onResetFilters={list.onResetFilters}
        facets={facets ?? list.facets}
        visibleFacets={["endpoint"]}
      />
    </>
  );
}

const box = (name: string) => screen.getByRole("checkbox", { name: new RegExp(`^${name.replace("?", "\\?")}( |$)`) });
const kept = () => screen.getByRole("status", { name: "kept" }).textContent;
const saved = () => screen.getByRole("status", { name: "saved" }).textContent;

describe("a saved endpoint filter in the sidebar", () => {
  it.each([[["/a?x=1"]], [["/a?x=1", "/a?x=2"]]])(
    "ticks the path of %j, and unticking it leaves nothing",
    async (values) => {
      render(<Wired saved={{ endpoint: values }} />);

      expect(box("/a")).toBeChecked();
      expect(box("/b")).not.toBeChecked();
      expect(kept()).toBe("/a?x=1 /a?x=2 /a");

      await userEvent.click(box("/a"));

      expect(saved()).toBe("null");
      expect(kept()).toBe("/a?x=1 /a?x=2 /a /b");
      expect(screen.queryByRole("button", { name: /reset/i })).not.toBeInTheDocument();
    },
  );

  it("writes the path when another option is ticked", async () => {
    render(<Wired saved={{ endpoint: ["/a?x=1"] }} />);

    await userEvent.click(box("/b"));

    expect(saved()).toBe('["/a","/b"]');
  });

  it("agrees with the filter on a consumer's own list of raw URLs", async () => {
    const own = { endpoint: ["/a?x=1", "/b"].map((name) => ({ name, label: name })) };
    render(<Wired saved={{ endpoint: ["/a?x=1"] }} facets={own} />);

    expect(box("/a?x=1")).toBeChecked();
    expect(box("/b")).not.toBeChecked();
    expect(kept()).toBe("/a?x=1 /a?x=2 /a");

    await userEvent.click(box("/a?x=1"));

    expect(saved()).toBe("null");
    expect(kept()).toBe("/a?x=1 /a?x=2 /a /b");
  });
});
