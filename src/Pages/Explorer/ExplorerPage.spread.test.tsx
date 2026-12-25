import { useClientSideTransactions } from "@msqd/lydia/Elements/Transactions";
import { endpointsOf, type Selection } from "@msqd/lydia/Models/Transactions/endpoints";
import { manyTransactions } from "@msqd/lydia/Models/Transactions/manyTransactions.samples";
import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ExplorerPage } from "./ExplorerPage";

const rows = manyTransactions(5);
const endpoints = endpointsOf(rows);
const selectedPath: Selection = { type: "api", apiName: rows[0]!.apiName ?? "unknown-api", segments: [] };

function SpreadExplorerPage() {
  return (
    <ExplorerPage
      {...useClientSideTransactions(rows)}
      endpoints={endpoints}
      selectedPath={selectedPath}
      selectedTransaction={null}
    />
  );
}

// A consumer's own page object: it type-checks as a spread, and carries keys the page does not know.
const apiPage = { nextCursor: "abc", links: { next: "/page/2" } };

function ApiExplorerPage() {
  return (
    <ExplorerPage
      {...useClientSideTransactions(rows)}
      {...apiPage}
      endpoints={endpoints}
      selectedPath={selectedPath}
      selectedTransaction={null}
    />
  );
}

// The real list is rendered here: it passes what it does not know to its `div`.
describe("ExplorerPage given the result of useClientSideTransactions", () => {
  afterEach(() => vi.restoreAllMocks());

  it("keeps what only the hook returns off the list's DOM and out of React's warnings", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { container } = render(<SpreadExplorerPage />);

    expect(container.querySelector("[facets], [onfilterschange], [onsearchchange]")).toBeNull();
    expect(error).not.toHaveBeenCalled();
  });

  it("passes only its list props on: an extra key never reaches the list's DOM", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { container } = render(<ApiExplorerPage />);

    expect(container.querySelector("[nextcursor], [links]")).toBeNull();
    expect(error).not.toHaveBeenCalled();
  });
});
