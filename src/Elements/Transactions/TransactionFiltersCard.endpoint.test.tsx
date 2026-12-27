import { useFacetState } from "@msqd/lydia/Components/Facets";
import { useClientSideTransactions } from "@msqd/lydia/Elements/Transactions";
import type { Filters } from "@msqd/lydia/Models/Filters";
import type { TransactionFacets } from "@msqd/lydia/Models/Transactions/facets";
import { filterTransactions } from "@msqd/lydia/Models/Transactions/filtering";
import type { Transaction } from "@msqd/lydia/Models/Transactions/types";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TransactionFiltersCard } from "./TransactionFiltersCard";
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

const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const box = (name: string) => screen.getByRole("checkbox", { name: new RegExp(`^${literal(name)}( |$)`) });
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

const rowName = (value: string) => value || "(empty)";
const optionsFor = (values: readonly string[]) => values.map((value) => ({ name: value, label: rowName(value) }));

/** The card alone, its saved values held in state, and what it sends on each change. */
function Card({ offered, saved, send }: { offered: readonly string[]; saved: readonly string[]; send: Send }) {
  const { filters, handleFilterChange, resetFilters } = useFacetState({ endpoint: [...saved] });

  return (
    <TransactionFiltersCard
      filters={filters}
      onFiltersChange={(name, value) => {
        send(value);
        handleFilterChange(name, value);
      }}
      onResetFilters={resetFilters}
      facets={{ endpoint: optionsFor(offered) }}
      visibleFacets={["endpoint"]}
    />
  );
}

type Send = (value: unknown) => void;

const urls = ["/a?x=1", "/a?x=2", "/a", "/b", "/c?z=1", "?q=1"];
const allOfA = ["/a?x=1", "/a?x=2", "/a"];

// `untick` and `tick` are each one click on the saved state: the row, then what is sent.
const cases = [
  {
    case: "paths alone",
    offered: ["/a", "/b"],
    saved: ["/a?x=1"],
    ticked: ["/a"],
    kept: allOfA,
    untick: ["/a", undefined],
    tick: ["/b", ["/a", "/b"]],
  },
  {
    case: "raw URLs alone",
    offered: ["/a?x=1", "/a?x=2", "/b"],
    saved: ["/a?x=1"],
    ticked: ["/a?x=1"],
    kept: allOfA,
    untick: ["/a?x=1", undefined],
    tick: ["/b", ["/a?x=1", "/b"]],
  },
  {
    case: "paths and raw URLs mixed",
    offered: ["/a", "/b", "/c?z=1"],
    saved: ["/a?x=1"],
    ticked: ["/a"],
    kept: allOfA,
    untick: ["/a", undefined],
    tick: ["/c?z=1", ["/a", "/c?z=1"]],
  },
  {
    case: "an empty name among paths",
    offered: ["/a", "/b", ""],
    saved: ["/a?x=1"],
    ticked: ["/a"],
    kept: allOfA,
    untick: ["/a", undefined],
    tick: ["", ["/a", ""]],
  },
  {
    case: "a saved empty name",
    offered: ["/a", ""],
    saved: [""],
    ticked: [""],
    kept: ["?q=1"],
    untick: ["", undefined],
    tick: ["/a", ["/a", ""]],
  },
  {
    case: "a value offered both raw and as a path",
    offered: ["/a", "/a?x=1", "/b"],
    saved: ["/a?x=1"],
    ticked: ["/a?x=1"],
    kept: allOfA,
    untick: ["/a?x=1", undefined],
    tick: ["/b", ["/a?x=1", "/b"]],
  },
  {
    case: "two saved values of one path",
    offered: ["/a", "/b"],
    saved: ["/a?x=1", "/a?x=2"],
    ticked: ["/a"],
    kept: allOfA,
    untick: ["/a", undefined],
    tick: ["/b", ["/a", "/b"]],
  },
  {
    case: "a saved value whose path is not offered",
    offered: ["/a", "/b"],
    saved: ["/a?x=1", "/nowhere?x=1"],
    ticked: ["/a"],
    kept: allOfA,
    untick: ["/a", ["/nowhere?x=1"]],
    tick: ["/b", ["/a", "/b", "/nowhere?x=1"]],
  },
] as const;

describe("a saved endpoint value against the options offered", () => {
  it.each(cases)("ticks and keeps for $case", ({ offered, saved, ticked, kept }) => {
    render(<Card offered={offered} saved={saved} send={vi.fn()} />);

    const rows = offered.filter((value) => box(rowName(value)).matches(":checked"));
    expect(rows).toEqual(ticked);
    const filtered = filterTransactions(urls.map(transaction), { filters: { endpoint: [...saved] } });
    expect(filtered.map(({ url }) => url)).toEqual(kept);
  });

  it.each(
    cases.flatMap(({ untick, tick, ...row }) => [
      { ...row, click: untick },
      { ...row, click: tick },
    ]),
  )("sends what is left after a click on $click.0 for $case", async ({ offered, saved, click: [row, sent] }) => {
    const send = vi.fn();
    render(<Card offered={offered} saved={saved} send={send} />);

    await userEvent.click(box(rowName(row)));

    expect(send).toHaveBeenCalledExactlyOnceWith(sent);
  });

  // The way out for a server that matches raw URLs: it keeps the saved values among the options it sends.
  it("ticks and sends a saved raw URL that a server keeps among its options", async () => {
    const send = vi.fn();
    render(<Card offered={["/a", "/b", "/a?x=1"]} saved={["/a?x=1"]} send={send} />);

    expect(box("/a?x=1")).toBeChecked();
    expect(box("/a")).not.toBeChecked();
    expect(box("/b")).not.toBeChecked();

    await userEvent.click(box("/b"));
    expect(send).toHaveBeenLastCalledWith(["/b", "/a?x=1"]);

    await userEvent.click(box("/a?x=1"));
    expect(send).toHaveBeenLastCalledWith(["/b"]);

    await userEvent.click(box("/a"));
    expect(send).toHaveBeenLastCalledWith(["/a", "/b"]);
  });
});

describe("a facet that is not shown", () => {
  it("has its options left unread", () => {
    const read = vi.fn();
    const facets: TransactionFacets = { method: optionsFor(["GET"]) };
    for (const name of ["endpoint", "status", "cacheStatus", "flags", "tags"] as const) {
      Object.defineProperty(facets, name, { enumerable: true, get: () => read(name) });
    }

    render(
      <TransactionFiltersCard
        filters={{ endpoint: ["/a?x=1"] }}
        onFiltersChange={vi.fn()}
        onResetFilters={vi.fn()}
        facets={facets}
        visibleFacets={["method"]}
      />,
    );

    expect(box("GET")).toBeInTheDocument();
    expect(read).not.toHaveBeenCalled();
  });
});
