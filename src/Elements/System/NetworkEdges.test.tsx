import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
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
});
