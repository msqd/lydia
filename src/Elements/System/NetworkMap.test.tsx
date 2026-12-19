import type { NetworkTopology } from "@msqd/lydia/Models/System";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NetworkMap } from "./NetworkMap";
import { sampleTopology } from "./NetworkMap.samples";

// The assertions read formatted text: pin its locale, whatever the machine's.
vi.mock("@msqd/lydia/Models/Formatting", async (importOriginal) => {
  const { pinFormattingLocale } = await import("@msqd/lydia/Models/Formatting.test-utils");
  return pinFormattingLocale(await importOriginal<typeof import("@msqd/lydia/Models/Formatting")>(), "en-US");
});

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

  it("lets a consumer padding class set the map's padding", () => {
    const { container } = render(<NetworkMap topology={sampleTopology} className="p-4" />);

    const card = container.firstElementChild as HTMLElement;
    expect(card).toHaveClass("p-4");
    expect(card).not.toHaveClass("p-3");
    expect(card.firstElementChild).not.toHaveClass("p-3", "p-4");
  });

  it("pads the map with 12 px by default", () => {
    const { container } = render(<NetworkMap topology={sampleTopology} />);

    expect(container.firstElementChild).toHaveClass("p-3");
  });
});
