import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { longVersion, sampleDependencies } from "./System.samples";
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

  it("keeps duplicate names distinct and shows exactly the new rows after a re-render", () => {
    const rows = () => screen.getAllByRole("listitem").map((item) => item.textContent);
    const { rerender } = render(
      <SystemDependencies
        dependencies={[
          { name: "six", version: "1.16.0" },
          { name: "six", version: "1.17.0" },
          { name: "zz", version: "1" },
        ]}
      />,
    );
    expect(rows()).toEqual(["six1.16.0", "six1.17.0", "zz1"]);

    rerender(
      <SystemDependencies
        dependencies={[
          { name: "zz", version: "1" },
          { name: "six", version: "1.17.0" },
          { name: "aa", version: "2" },
        ]}
      />,
    );

    expect(rows()).toEqual(["aa2", "six1.17.0", "zz1"]);
  });

  it("lists exact duplicates once each", () => {
    render(
      <SystemDependencies
        dependencies={[
          { name: "six", version: "1" },
          { name: "six", version: "1" },
        ]}
      />,
    );

    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("lets a long version break inside its row", () => {
    render(<SystemDependencies dependencies={[{ name: "harp", version: longVersion }]} />);

    expect(screen.getByText(longVersion)).toHaveClass("break-all", "max-w-1/2");
  });

  it("renders like its snapshot", () => {
    const { container } = render(<SystemDependencies dependencies={sampleDependencies} />);

    expect(container.firstChild).toMatchSnapshot();
  });

  it("says there are no dependencies, in an empty list without items", () => {
    render(<SystemDependencies dependencies={[]} />);

    expect(screen.getByText("No dependencies")).toBeInTheDocument();
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });

  it("hides the empty-state icon from assistive technology", () => {
    const { container } = render(<SystemDependencies dependencies={[]} />);

    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("keeps the props given to the list when it is empty", () => {
    render(<SystemDependencies dependencies={[]} aria-label="Packages" className="mt-4" />);

    expect(screen.getByRole("list", { name: "Packages" })).toHaveClass("mt-4");
  });

  it.each([null, undefined])("shows the empty state, not a crash, when dependencies is %s", (missing) => {
    render(<SystemDependencies dependencies={missing as unknown as []} />);

    expect(screen.getByText("No dependencies")).toBeInTheDocument();
  });

  it("does not show the empty state next to packages", () => {
    render(<SystemDependencies dependencies={sampleDependencies} />);

    expect(screen.queryByText("No dependencies")).not.toBeInTheDocument();
  });
});
