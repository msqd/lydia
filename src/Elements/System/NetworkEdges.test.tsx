import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { NetworkEdges, type NetworkEdgesProps } from "./NetworkEdges";

// Two nodes against the top of the map: the line between them runs at y=10.
const positions: NetworkEdgesProps["positions"] = {
  entrypoints: [],
  proxies: [{ id: "p", x: 0, y: 0, width: 100, height: 20 }],
  endpoints: [{ id: "e", x: 300, y: 0, width: 100, height: 20 }],
};

const connection: NetworkEdgesProps["connections"][number] = {
  from: "p",
  to: "e",
  type: "proxy-endpoint",
  circuitBreaker: { status: "closed", failureRate: 0 },
};

const pickerTops = (connections: NetworkEdgesProps["connections"]) => {
  const { container } = render(<NetworkEdges connections={connections} positions={positions} />);
  return [...container.querySelectorAll("foreignObject")].map((picker) => picker.getAttribute("y"));
};

describe("NetworkEdges", () => {
  it("keeps a picker that overlaps no other at the middle of its edge, however high", () => {
    expect(pickerTops([connection])).toEqual(["-2"]);
  });

  it("stacks colliding pickers downwards from there, not further down than that", () => {
    expect(pickerTops([connection, connection])).toEqual(["-2", "22"]);
  });

  it("is read-only without its callback, the state given as text", () => {
    render(<NetworkEdges connections={[connection]} positions={positions} />);

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByText("Circuit breaker state: Closed")).toBeInTheDocument();
  });

  it("reports the ends and the state picked, not the state already shown", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<NetworkEdges connections={[connection]} positions={positions} onCircuitBreakerChange={onChange} />);
    const pick = async (state: string) => {
      await user.click(screen.getByRole("button", { name: /Circuit breaker state/ }));
      await user.click(await screen.findByRole("option", { name: state }));
    };

    await pick("Closed");
    expect(onChange).not.toHaveBeenCalled();
    await pick("Open");

    expect(onChange).toHaveBeenCalledExactlyOnceWith("p", "e", "open");
  });

  it("skips a null connection, with or without its callback", () => {
    const holed = [null, connection, undefined] as unknown as NetworkEdgesProps["connections"];

    expect(pickerTops(holed)).toEqual(["-2"]);
    render(<NetworkEdges connections={holed} positions={positions} onCircuitBreakerChange={vi.fn()} />);
    expect(screen.getByRole("button", { name: /Circuit breaker state/ })).toBeInTheDocument();
  });

  it("is read-only with a state it does not know, given as text", () => {
    const unknown = { ...connection, circuitBreaker: { status: "toString" as never, failureRate: 0 } };
    const { container } = render(<NetworkEdges connections={[unknown]} positions={positions} />);

    expect(container.querySelector("foreignObject")?.textContent).toBe("Circuit breaker state: ?toString");
  });
});
