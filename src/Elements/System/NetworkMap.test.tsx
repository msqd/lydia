import type { NetworkTopology } from "@msqd/lydia/Models/System";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { NetworkMap } from "./NetworkMap";
import { sampleTopology } from "./NetworkMap.samples";

const failureRates = () => screen.getAllByText(/^\d+\.\d%$/).map((el) => el.textContent);

describe("NetworkMap", () => {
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

  it("keeps the current edges when re-rendered with the same topology", () => {
    const { rerender } = render(<NetworkMap topology={sampleTopology} />);
    fireEvent.click(screen.getByText("1.2%"));
    fireEvent.click(screen.getByText("Open"));
    expect(screen.getAllByText(/○/)).toHaveLength(2);

    rerender(<NetworkMap topology={sampleTopology} />);

    expect(screen.getAllByText(/○/)).toHaveLength(2);
  });

  it("resets the local edits when re-rendered with a new connections array of equal content", () => {
    const { rerender } = render(<NetworkMap topology={sampleTopology} />);
    fireEvent.click(screen.getByText("1.2%"));
    fireEvent.click(screen.getByText("Open"));
    expect(screen.getAllByText(/○/)).toHaveLength(2);

    rerender(<NetworkMap topology={{ ...sampleTopology, connections: [...sampleTopology.connections] }} />);

    expect(screen.getAllByText(/○/)).toHaveLength(1);
  });

  it("keeps the local edits when re-rendered with a new topology object reusing the same connections", () => {
    const { rerender } = render(<NetworkMap topology={sampleTopology} />);
    fireEvent.click(screen.getByText("1.2%"));
    fireEvent.click(screen.getByText("Open"));
    expect(screen.getAllByText(/○/)).toHaveLength(2);

    rerender(<NetworkMap topology={{ ...sampleTopology }} />);

    expect(screen.getAllByText(/○/)).toHaveLength(2);
  });
});
