import type { CircuitBreakerState, NetworkConnection, NetworkTopology } from "@msqd/lydia/Models/System";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { NetworkMap } from "./NetworkMap";
import {
  buildTopology,
  clearTopology,
  crossingTopology,
  meshTopology,
  sampleTopology,
  sharedEntrypointTopology,
} from "./NetworkMap.samples";

// The assertions read formatted text: pin its locale, whatever the machine's.
vi.mock("@msqd/lydia/Models/Formatting", async (importOriginal) => {
  const { pinFormattingLocale } = await import("@msqd/lydia/Models/Formatting.test-utils");
  return pinFormattingLocale(await importOriginal<typeof import("@msqd/lydia/Models/Formatting")>(), "en-US");
});

const pickOnFirstEdge = async (state = "Open") => {
  const user = userEvent.setup();
  await user.click(screen.getByText("1.2%"));
  await user.click(await screen.findByRole("option", { name: state }));
};

/** The state each edge shows, read from its badge's glyph. */
const shownStates = (container: HTMLElement) =>
  [...container.querySelectorAll("foreignObject")].map((edge) => edge.textContent?.match(/[●◐○]/)?.[0]);

const sampleStates = ["●", "●", "○", "●"];

const pickers = () => screen.queryAllByRole("button", { name: /Circuit breaker state/ });

const scrollBoxOf = (container: HTMLElement) => container.querySelector(".network-map-scroll") as HTMLElement;

/** The first proxy to endpoint connection of the sample. */
const firstBreaker = sampleTopology.connections.find((conn) => conn.type === "proxy-endpoint") as NetworkConnection;

const withStatus = (topology: NetworkTopology, status: CircuitBreakerState): NetworkTopology => ({
  ...topology,
  connections: topology.connections.map((conn) =>
    conn === firstBreaker ? { ...conn, circuitBreaker: { status, failureRate: 1.2 } } : conn,
  ),
});

const failureRates = () => screen.getAllByText(/^\d+\.\d%$/).map((el) => el.textContent);

const topNodeOf = (name: string) => (screen.getByText(name).closest(".absolute") as HTMLElement).style.top;

const pickerTops = (container: HTMLElement) =>
  [...container.querySelectorAll("foreignObject")].map((picker) => picker.getAttribute("y"));

describe("NetworkMap", () => {
  it("keeps every position of a topology where nothing overlaps", () => {
    const { container } = render(<NetworkMap topology={clearTopology} />);

    expect(["a", "b", "c", "d"].map((id) => topNodeOf(`entry-${id}`))).toEqual(["50px", "145px", "240px", "335px"]);
    // Proxy 1 sits between its two entrypoints, Proxy 2 level with its own.
    expect([topNodeOf("Proxy 1"), topNodeOf("Proxy 2")]).toEqual(["97.5px", "335px"]);
    expect([topNodeOf("Service 1"), topNodeOf("Service 2"), topNodeOf("Service 3")]).toEqual([
      "97.5px",
      "335px",
      "240px",
    ]);
    expect(pickerTops(container)).toEqual(["120.5", "358"]);
  });

  it("stacks the nodes and pickers that collide around where they were", () => {
    const { container } = render(<NetworkMap topology={crossingTopology} />);

    expect([topNodeOf("Service 1"), topNodeOf("Service 2")]).toEqual(["97.5px", "192.5px"]);
    expect(pickerTops(container)).toEqual(["96.75", "179.75", "203.75"]);
  });

  it("stacks two proxies that want the same place", () => {
    render(<NetworkMap topology={sharedEntrypointTopology} />);

    expect([topNodeOf("Proxy 1"), topNodeOf("Proxy 2")]).toEqual(["50px", "145px"]);
  });

  it("gives an endpoint without connection its own row and grows to hold it", () => {
    const { container } = render(<NetworkMap topology={buildTopology(2, 2, [[2, 1]])} />);

    expect([topNodeOf("Service 1"), topNodeOf("Service 2")]).toEqual(["97.5px", "192.5px"]);
    expect(container.querySelector<HTMLElement>(".network-map-scroll")?.style.minHeight).toBe("312.5px");
  });

  it("grows to hold the lowest picker", () => {
    const { container } = render(<NetworkMap topology={meshTopology(5)} />);

    // 25 pickers stacked from the first row, 24 px apart: the nodes end at 500.
    expect(Math.max(...pickerTops(container).map(Number))).toBe(626);
    expect(container.querySelector<HTMLElement>(".network-map-scroll")?.style.minHeight).toBe("700px");
  });

  it("renders an empty topology", () => {
    const { container } = render(
      <NetworkMap topology={{ entrypoints: [], proxies: [], endpoints: [], connections: [] }} />,
    );

    expect(container.querySelector<HTMLElement>(".network-map-scroll")?.style.minHeight).toBe("50px");
  });

  it("keeps apart the pickers of a connection listed twice", () => {
    const error = vi.spyOn(console, "error");
    const { container } = render(
      <NetworkMap
        topology={buildTopology(1, 1, [
          [1, 1],
          [1, 1],
        ])}
      />,
    );

    expect(pickerTops(container)).toEqual(["61", "85"]);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it("draws every line before the pickers, which keep the order of the connections", () => {
    const { container } = render(<NetworkMap topology={sampleTopology} />);

    const graphic = container.querySelector("svg > title")?.parentElement as Element;
    const drawn = [...graphic.children].map((el) => el.tagName).filter((tag) => !["title", "defs"].includes(tag));
    expect(drawn).toEqual([...Array(8).fill("path"), ...Array(4).fill("foreignObject")]);
    expect(failureRates()).toEqual(["1.2%", "0.8%", "15.3%", "2.1%"]);
  });

  it("keeps the pickers in the order of the connections, wherever they sit", () => {
    render(<NetworkMap topology={{ ...sampleTopology, connections: [...sampleTopology.connections].reverse() }} />);

    expect(failureRates()).toEqual(["2.1%", "15.3%", "0.8%", "1.2%"]);
  });

  it("shows the new edges when the topology connections change", () => {
    const { rerender } = render(<NetworkMap topology={sampleTopology} />);
    expect(failureRates()).toEqual(["1.2%", "0.8%", "15.3%", "2.1%"]);

    const next: NetworkTopology = {
      ...sampleTopology,
      connections: sampleTopology.connections.map((conn) =>
        conn.type === "proxy-endpoint" && conn.to === "svc-users"
          ? { ...conn, circuitBreaker: { status: "open", failureRate: 9.9 } }
          : conn,
      ),
    };
    rerender(<NetworkMap topology={next} />);

    expect(failureRates()).toEqual(["1.2%", "9.9%", "15.3%", "2.1%"]);
  });

  describe("a circuit breaker change", () => {
    it("is reported once, with the connection of the topology and the state picked", async () => {
      const onChange = vi.fn();
      render(<NetworkMap topology={sampleTopology} onCircuitBreakerChange={onChange} />);

      await pickOnFirstEdge();

      expect(onChange).toHaveBeenCalledExactlyOnceWith(firstBreaker, "open");
      expect(onChange.mock.calls[0]?.[0]).toBe(firstBreaker);
    });

    it("is reported once when picked by keyboard", async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      const { container } = render(<NetworkMap topology={sampleTopology} onCircuitBreakerChange={onChange} />);

      await user.tab();
      await user.keyboard("{Enter}");
      await screen.findByRole("listbox");
      await user.keyboard("{End}{Enter}");

      expect(onChange).toHaveBeenCalledExactlyOnceWith(firstBreaker, "open");
      expect(shownStates(container)).toEqual(sampleStates);
    });

    it("is not reported for the state already shown", async () => {
      const onChange = vi.fn();
      render(<NetworkMap topology={sampleTopology} onCircuitBreakerChange={onChange} />);

      await pickOnFirstEdge("Closed");

      expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
      expect(onChange).not.toHaveBeenCalled();
    });

    it("shows only once the topology holds it", async () => {
      const { container, rerender } = render(
        <NetworkMap topology={sampleTopology} onCircuitBreakerChange={() => {}} />,
      );

      await pickOnFirstEdge();
      expect(shownStates(container)).toEqual(sampleStates);
      rerender(<NetworkMap topology={{ ...sampleTopology }} onCircuitBreakerChange={() => {}} />);
      expect(shownStates(container)).toEqual(sampleStates);

      rerender(<NetworkMap topology={withStatus(sampleTopology, "open")} onCircuitBreakerChange={() => {}} />);
      expect(shownStates(container)).toEqual(["○", "●", "○", "●"]);
    });

    it("leaves the map as it was when the callback throws", async () => {
      const thrown: unknown[] = [];
      const catchThrown = (event: ErrorEvent) => {
        event.preventDefault();
        thrown.push(event.error);
      };
      window.addEventListener("error", catchThrown);
      const refusal = new Error("refused");
      const onChange = vi.fn(() => {
        throw refusal;
      });
      const { container } = render(<NetworkMap topology={sampleTopology} onCircuitBreakerChange={onChange} />);

      await pickOnFirstEdge();
      await vi.waitFor(() => expect(thrown).toContain(refusal));
      window.removeEventListener("error", catchThrown);

      expect(onChange).toHaveBeenCalledOnce();
      expect(shownStates(container)).toEqual(sampleStates);
    });

    it("names which of two edges with the same ends was picked", async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      const topology = buildTopology(1, 1, [
        [1, 1],
        [1, 1],
      ]);
      render(<NetworkMap topology={topology} onCircuitBreakerChange={onChange} />);

      await user.click(pickers()[1] as HTMLElement);
      await user.click(await screen.findByRole("option", { name: "Open" }));

      expect(onChange).toHaveBeenCalledOnce();
      expect(onChange.mock.calls[0]?.[0]).toBe(topology.connections.filter((c) => c.type === "proxy-endpoint")[1]);
    });

    it("is reported for the connection of a topology replaced while the picker is open", async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      const { rerender } = render(<NetworkMap topology={sampleTopology} onCircuitBreakerChange={onChange} />);
      await user.click(screen.getByText("1.2%"));
      await screen.findByRole("listbox");

      const next = withStatus(sampleTopology, "half-open");
      rerender(<NetworkMap topology={next} onCircuitBreakerChange={onChange} />);
      expect(screen.getByRole("option", { name: "Half-Open" })).toHaveAttribute("aria-selected", "true");
      await user.click(screen.getByRole("option", { name: "Closed" }));

      expect(onChange).toHaveBeenCalledExactlyOnceWith(
        next.connections.find((c) => c.type === "proxy-endpoint"),
        "closed",
      );
    });
  });

  describe("without onCircuitBreakerChange", () => {
    it("shows each state with no picker, and as text", () => {
      const { container } = render(<NetworkMap topology={sampleTopology} />);

      expect(pickers()).toEqual([]);
      expect(screen.queryByRole("button")).not.toBeInTheDocument();
      expect(shownStates(container)).toEqual(sampleStates);
      expect(screen.getAllByText(/^Circuit breaker state:/).map((el) => el.textContent)).toEqual([
        "Circuit breaker state: Closed",
        "Circuit breaker state: Closed",
        "Circuit breaker state: Open",
        "Circuit breaker state: Closed",
      ]);
    });

    it("makes its scroll box a named tab stop", async () => {
      const { container } = render(<NetworkMap topology={sampleTopology} />);

      await userEvent.tab();

      expect(screen.getByRole("group", { name: "Network map" })).toBe(scrollBoxOf(container));
      expect(scrollBoxOf(container)).toHaveFocus();
    });

    it("switches between the two modes as the callback comes and goes, an open list closing", async () => {
      const user = userEvent.setup();
      const { container, rerender } = render(<NetworkMap topology={sampleTopology} />);

      rerender(<NetworkMap topology={sampleTopology} onCircuitBreakerChange={() => {}} />);
      expect(pickers()).toHaveLength(4);
      expect(scrollBoxOf(container)).not.toHaveAttribute("tabindex");
      expect(screen.queryByRole("group", { name: "Network map" })).not.toBeInTheDocument();
      expect(screen.queryByText(/^Circuit breaker state:/)).not.toBeInTheDocument();
      await user.click(screen.getByText("1.2%"));
      await screen.findByRole("listbox");

      rerender(<NetworkMap topology={sampleTopology} />);
      expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
      expect(pickers()).toEqual([]);
      expect(scrollBoxOf(container)).toHaveAttribute("tabindex", "0");
    });
  });

  it("is a tab stop when it has no picker to focus, callback or not", () => {
    const { container } = render(<NetworkMap topology={buildTopology(1, 1, [])} onCircuitBreakerChange={() => {}} />);

    expect(scrollBoxOf(container)).toHaveAttribute("tabindex", "0");
  });

  it("lets a consumer padding class set the map's padding", () => {
    const { container } = render(<NetworkMap topology={sampleTopology} className="p-4" />);

    const card = container.firstElementChild as HTMLElement;
    expect(card).toHaveClass("p-4");
    expect(card).not.toHaveClass("p-3");
    expect(card.firstElementChild).not.toHaveClass("p-3");
  });

  it("pads the map with 12 px by default", () => {
    const { container } = render(<NetworkMap topology={sampleTopology} />);

    expect(container.firstElementChild).toHaveClass("p-3");
  });

  it("reserves no band under the map for the picker's list", () => {
    const { container } = render(<NetworkMap topology={sampleTopology} />);

    const scrollBox = container.querySelector<HTMLElement>(".network-map-scroll");
    expect(scrollBox?.style.paddingBottom).toBe("");
  });

  it("names the connections graphic and leaves its picker reachable", () => {
    const { container } = render(<NetworkMap topology={sampleTopology} onCircuitBreakerChange={() => {}} />);

    const title = container.querySelector("svg > title");
    expect(title?.textContent).toBe("Connections");
    expect(title?.parentElement).not.toHaveAttribute("aria-hidden");
    expect(screen.getAllByRole("button", { name: "Circuit breaker state" }).length).toBeGreaterThan(0);
  });

  describe("a connection from a node the topology does not hold", () => {
    it("is reported once", () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

      render(<NetworkMap topology={withGhost(sampleTopology)} />);

      expect(warn.mock.calls).toEqual([
        ["Missing node for connection: ghost-entrypoint -> proxy-api"],
        ["Missing node for connection: ghost-proxy -> svc-orders"],
      ]);
    });

    const withGhost = (topology: NetworkTopology): NetworkTopology => ({
      ...topology,
      connections: [
        { from: "ghost-entrypoint", to: "proxy-api", type: "entrypoint-proxy" },
        {
          from: "ghost-proxy",
          to: "svc-orders",
          type: "proxy-endpoint",
          circuitBreaker: { status: "closed", failureRate: 0 },
        },
        ...topology.connections,
      ],
    });

    it("renders without it, nodes placed as without that connection", () => {
      const { unmount } = render(<NetworkMap topology={sampleTopology} />);
      const expected = [topNodeOf("API Gateway"), topNodeOf("Order Service")];
      unmount();

      render(<NetworkMap topology={withGhost(sampleTopology)} />);

      expect([topNodeOf("API Gateway"), topNodeOf("Order Service")]).toEqual(expected);
    });

    it("places a proxy whose only connection is dangling at its default row", () => {
      const lone: NetworkTopology = {
        entrypoints: [],
        proxies: [{ id: "p", name: "Lone Proxy", implementation: "harp" }],
        endpoints: [{ id: "e", name: "Lone Endpoint", url: "x:1", health: "healthy" }],
        connections: [
          { from: "nobody", to: "p", type: "entrypoint-proxy" },
          { from: "nobody", to: "e", type: "proxy-endpoint", circuitBreaker: { status: "closed", failureRate: 0 } },
        ],
      };

      render(<NetworkMap topology={lone} />);

      expect(topNodeOf("Lone Proxy")).toBe("50px");
      expect(topNodeOf("Lone Endpoint")).toBe("50px");
    });
  });

  describe("with a breaker that has no failure rate", () => {
    const rateless = {
      ...sampleTopology,
      connections: sampleTopology.connections.map((conn) =>
        conn === firstBreaker ? { ...conn, circuitBreaker: { status: "half-open" as const } } : conn,
      ),
    };

    it("names the state once on a read-only map, the others as they were", () => {
      const { container } = render(<NetworkMap topology={rateless} />);

      expect([...container.querySelectorAll("foreignObject")].map((edge) => edge.textContent)).toEqual([
        "Circuit breaker state: ◐Half-Open",
        "Circuit breaker state: Closed●0.8%",
        "Circuit breaker state: Open○15.3%",
        "Circuit breaker state: Closed●2.1%",
      ]);
    });

    it("names the state in the picker, which changes it", async () => {
      const onChange = vi.fn();
      const user = userEvent.setup();
      render(<NetworkMap topology={rateless} onCircuitBreakerChange={onChange} />);

      expect(pickers()[0]).toHaveTextContent(/^◐Half-Open$/);
      await user.click(screen.getByText("Half-Open"));
      await user.click(await screen.findByRole("option", { name: "Open" }));

      expect(onChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ to: firstBreaker.to }), "open");
    });
  });

  describe("with values it does not know", () => {
    const [first] = sampleTopology.endpoints;
    const withHealth = (health: unknown) =>
      ({
        ...sampleTopology,
        endpoints: [{ ...first, health }, ...sampleTopology.endpoints.slice(1)],
      }) as NetworkTopology;

    it.each(["on fire", "toString", "__proto__"])("shows the health %j on a grey badge", (health) => {
      render(<NetworkMap topology={withHealth(health)} />);

      expect(screen.getByTestId("badge-default")).toHaveTextContent(health);
      expect(screen.getByTestId("badge-default").textContent).toBe(health);
    });

    it.each([undefined, null, " ", 0, {}])("reads the health %j as Unknown", (health) => {
      render(<NetworkMap topology={withHealth(health)} />);

      expect(screen.getByTestId("badge-default").textContent).toBe("Unknown");
    });

    it("cuts a long health by style, the node's size unchanged", () => {
      const long = "failing-over-to-the-secondary-region-since-last-tuesday";
      render(<NetworkMap topology={withHealth(long)} />);

      expect(screen.getByText(long)).toHaveClass("truncate");
      expect(screen.getByTestId("badge-default")).toHaveClass("max-w-24", "shrink-0");
      expect(screen.getByTestId("badge-default")).toHaveAttribute("title", long);
    });

    it("leaves the badges of the known health states as they were", () => {
      render(<NetworkMap topology={sampleTopology} />);

      const badge = screen.getByText("degraded");
      expect(badge).toHaveAttribute("data-testid", "badge-warning");
      expect(badge).not.toHaveAttribute("title");
      expect(screen.queryByTestId("badge-default")).not.toBeInTheDocument();
    });

    it("names an unknown breaker state once to a screen reader on a read-only map", () => {
      const { container } = render(<NetworkMap topology={withStatus(sampleTopology, "on fire" as never)} />);

      const edge = container.querySelector("foreignObject") as Element;
      expect(edge.textContent).toBe("Circuit breaker state: ?on fire");
    });

    it("lets an unknown breaker state be changed on the map", async () => {
      const onChange = vi.fn();
      const user = userEvent.setup();
      render(
        <NetworkMap topology={withStatus(sampleTopology, "on fire" as never)} onCircuitBreakerChange={onChange} />,
      );

      await user.click(screen.getByText("on fire"));
      await user.click(await screen.findByRole("option", { name: "Open" }));

      expect(onChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ to: firstBreaker.to }), "open");
    });

    it.each(["entrypoints", "proxies", "endpoints", "connections"] as const)("skips a null entry in %s", (list) => {
      const holed = {
        ...sampleTopology,
        [list]: [null, ...sampleTopology[list], undefined],
      } as unknown as NetworkTopology;
      const clean = render(<NetworkMap topology={sampleTopology} />);
      const expected = clean.container.innerHTML;
      clean.unmount();

      const { container } = render(<NetworkMap topology={holed} />);

      expect(container.innerHTML).toBe(expected);
    });
  });
});
