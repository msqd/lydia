import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { sampleDependencies } from "./System.samples";
import { SystemDependencies } from "./SystemDependencies";

const names = () => screen.getAllByRole("listitem").map((item) => item.firstElementChild?.textContent);

describe("SystemDependencies", () => {
  it("lists the packages sorted by name, whatever the input order", () => {
    render(<SystemDependencies dependencies={sampleDependencies} />);

    expect(names()).toEqual(sampleDependencies.map(({ name }) => name).sort((a, b) => a.localeCompare(b, "en")));
    expect(names()[0]).toBe("@scope/a-very-long-package-name-that-keeps-going-and-going-and-going");
  });

  it("does not reorder the array it is given", () => {
    const input = [
      { name: "b", version: "1" },
      { name: "a", version: "2" },
    ];
    render(<SystemDependencies dependencies={input} />);

    expect(input.map(({ name }) => name)).toEqual(["b", "a"]);
  });

  it("sorts regardless of case", () => {
    render(
      <SystemDependencies
        dependencies={[
          { name: "Zeta", version: "1" },
          { name: "alpha", version: "1" },
        ]}
      />,
    );

    expect(names()).toEqual(["alpha", "Zeta"]);
  });

  it("shows each version next to its name", () => {
    render(<SystemDependencies dependencies={[{ name: "httpx", version: "0.28.1" }]} />);

    expect(within(screen.getByRole("listitem")).getByText("0.28.1")).toBeInTheDocument();
  });

  it("renders an empty list without items", () => {
    render(<SystemDependencies dependencies={[]} />);

    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });
});
