import type { CircuitBreakerState, NetworkConnection, NetworkTopology } from "@msqd/lydia/Models/System";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { NetworkEdges, type NetworkEdgesProps } from "./NetworkEdges";
import { NetworkMap } from "./NetworkMap";

const edge = (
  from: string,
  to: string,
  failureRate = 0,
  status: CircuitBreakerState = "closed",
): NetworkConnection => ({
  from,
  to,
  type: "proxy-endpoint",
  circuitBreaker: { status, failureRate },
});

// Told apart on screen by their failure rates.
const [first, second, third] = [edge("p", "e", 1), edge("p", "e", 2), edge("p", "e", 3, "half-open")];
const single = edge("p", "e", 1);
const other = edge("q", "e", 7);
// The two pairs that a `from-to` text would not tell apart.
const [left, right] = [edge("a", "b-c", 1), edge("a-b", "c", 2)];

const copy = (connections: NetworkConnection[]) => structuredClone(connections);

/** One row per node name, so that moving the names moves the nodes. */
const boxes = (ids: string[], x: number, top: number) =>
  ids.map((id, index) => ({ id, x, y: top + index * 100, width: 100, height: 20 }));
const proxies = ["p", "q", "a", "a-b"];
const endpoints = ["e", "b-c", "c"];

const topologyOf = (connections: NetworkConnection[], moved: boolean): NetworkTopology => ({
  entrypoints: [],
  proxies: (moved ? [...proxies].reverse() : proxies).map((id) => ({
    id,
    name: id,
    implementation: "HARP",
  })),
  endpoints: (moved ? [...endpoints].reverse() : endpoints).map((id) => ({
    id,
    name: id,
    url: `https://${id}.example`,
    health: "healthy",
  })),
  connections,
});

type Report = (connection: NetworkConnection, status: CircuitBreakerState) => void;

const components = {
  NetworkMap: (connections: NetworkConnection[], report: Report, moved = false) => (
    <NetworkMap topology={topologyOf(connections, moved)} onCircuitBreakerChange={report} />
  ),
  NetworkEdges: (connections: NetworkConnection[], report: Report, moved = false) => (
    <NetworkEdges
      connections={connections as NetworkEdgesProps["connections"]}
      positions={{
        entrypoints: [],
        proxies: boxes(proxies, 0, moved ? 40 : 0),
        endpoints: boxes(endpoints, 300, moved ? 80 : 0),
      }}
      // Its callback gets the ends: the connection is read back from them.
      onCircuitBreakerChange={(from, to, status) => report({ from, to } as NetworkConnection, status)}
    />
  ),
};

/** The connection whose picker is opened is the one showing `rate`. */
const open = async (rate: number) => {
  const user = userEvent.setup();
  await user.click(screen.getByText(`${rate.toFixed(1)}%`));
  await screen.findByRole("listbox");
  return user;
};

type Case = [name: string, before: NetworkConnection[], opened: number, after: NetworkConnection[]];

const closes: Case[] = [
  ["the first of two pairs sharing a key text is removed", [left, right], 1, [right]],
  ["the second of two pairs sharing a key text is removed", [left, right], 2, [left]],
  ["two with the same ends are reordered", [first, second], 1, [second, first]],
  ["two with the same ends lose the first, opened", [first, second], 1, [second]],
  ["two with the same ends lose the first, the last opened", [first, second], 2, [second]],
  ["two with the same ends lose the last", [first, second], 1, [first]],
  ["two with the same ends get one before", [first, second], 1, [third, first, second]],
  ["two with the same ends get one after", [first, second], 1, [first, second, third]],
  ["three with the same ends are reordered", [first, second, third], 2, [third, second, first]],
  ["three with the same ends lose the first", [first, second, third], 2, [second, third]],
  ["three with the same ends lose the last", [first, second, third], 1, [first, second]],
  ["three with the same ends get one before", [first, second, third], 1, [edge("p", "e", 4), first, second, third]],
  ["three with the same ends get one after", [first, second, third], 3, [first, second, third, edge("p", "e", 4)]],
  ["a single one gets a second before", [single], 1, [second, single]],
  ["a single one gets a second after", [single], 1, [single, second]],
  ["the edge is removed", [single, other], 1, [other]],
];

// `rate` is what the opened edge shows afterwards: its choice is made then.
type Kept = [...Case, index: number];

const staysOpen: Kept[] = [
  ["nothing changed, in new objects", [single, other], 1, copy([single, other]), 0],
  ["two with the same ends unchanged, in new objects", [first, second], 2, copy([first, second]), 1],
  ["only its failure rate changed", [single], 1, [edge("p", "e", 9)], 0],
  ["its status changed", [single], 1, [edge("p", "e", 1, "half-open")], 0],
  ["another connection is added before it", [single], 1, [other, ...copy([single])], 1],
  ["another connection is removed before it", [other, single], 1, copy([single]), 0],
  ["the pairs sharing a key text are reordered", [left, right], 1, [right, left], 1],
];

describe.each(Object.entries(components))("%s, a picker open while the connections change", (component, view) => {
  const reported = (connection: NetworkConnection) =>
    component === "NetworkMap" ? connection : { from: connection.from, to: connection.to };

  it.each(closes)("closes the list and reports nothing: %s", async (_, before, opened, after) => {
    const report = vi.fn();
    const { rerender } = render(view(before, report));
    await open(opened);

    rerender(view(after, report));

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(report).not.toHaveBeenCalled();
  });

  it.each(staysOpen)("keeps the list open: %s", async (_, before, opened, after, index) => {
    const report = vi.fn();
    const { rerender } = render(view(before, report));
    const user = await open(opened);

    rerender(view(after, report));
    await user.click(screen.getByRole("option", { name: "Open" }));

    expect(report).toHaveBeenCalledExactlyOnceWith(reported(after[index] as NetworkConnection), "open");
  });

  it("keeps the list open when the nodes move", async () => {
    const report = vi.fn();
    const { rerender } = render(view([single, other], report));
    const user = await open(1);

    rerender(view([single, other], report, true));
    await user.click(screen.getByRole("option", { name: "Open" }));

    expect(report).toHaveBeenCalledExactlyOnceWith(reported(single), "open");
  });

  it.each(closes)("reports nothing for a choice in flight: %s", async (_, before, opened, after) => {
    const report = vi.fn();
    const { rerender } = render(view(before, report));
    const user = await open(opened);
    await user.pointer({ keys: "[MouseLeft>]", target: screen.getByRole("option", { name: "Open" }) });

    rerender(view(after, report));
    await user.pointer("[/MouseLeft]");

    expect(report).not.toHaveBeenCalled();
  });

  it("reports a choice in flight across an unchanged connection", async () => {
    const report = vi.fn();
    const { rerender } = render(view([single], report));
    const user = await open(1);
    await user.pointer({ keys: "[MouseLeft>]", target: screen.getByRole("option", { name: "Open" }) });

    const after = copy([single]);
    rerender(view(after, report));
    await user.pointer("[/MouseLeft]");

    expect(report).toHaveBeenCalledExactlyOnceWith(reported(after[0] as NetworkConnection), "open");
  });
});
