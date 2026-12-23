import type { NetworkTopology } from "@msqd/lydia/Models/System";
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

const pickOpenOnFirstEdge = async () => {
  const user = userEvent.setup();
  await user.click(screen.getByText("1.2%"));
  await user.click(await screen.findByRole("option", { name: "Open" }));
};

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

  it("keeps the current edges when re-rendered with the same topology", async () => {
    const { rerender } = render(<NetworkMap topology={sampleTopology} />);
    await pickOpenOnFirstEdge();
    expect(screen.getAllByText(/○/)).toHaveLength(2);

    rerender(<NetworkMap topology={sampleTopology} />);

    expect(screen.getAllByText(/○/)).toHaveLength(2);
  });

  it("resets the local edits when re-rendered with a new connections array of equal content", async () => {
    const { rerender } = render(<NetworkMap topology={sampleTopology} />);
    await pickOpenOnFirstEdge();
    expect(screen.getAllByText(/○/)).toHaveLength(2);

    rerender(<NetworkMap topology={{ ...sampleTopology, connections: [...sampleTopology.connections] }} />);

    expect(screen.getAllByText(/○/)).toHaveLength(1);
  });

  it("keeps the local edits when re-rendered with a new topology object reusing the same connections", async () => {
    const { rerender } = render(<NetworkMap topology={sampleTopology} />);
    await pickOpenOnFirstEdge();
    expect(screen.getAllByText(/○/)).toHaveLength(2);

    rerender(<NetworkMap topology={{ ...sampleTopology }} />);

    expect(screen.getAllByText(/○/)).toHaveLength(2);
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
    const { container } = render(<NetworkMap topology={sampleTopology} />);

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
      warn.mockRestore();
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
});
