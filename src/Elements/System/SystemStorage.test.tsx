import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { longBackend, sampleStorage } from "./System.samples";
import { SystemStorage } from "./SystemStorage";

describe("SystemStorage", () => {
  it("shows the backend and the url verbatim", () => {
    render(<SystemStorage {...sampleStorage} />);

    expect(screen.getByText("PostgreSQL")).toBeInTheDocument();
    expect(screen.getByText(sampleStorage.url)).toBeInTheDocument();
  });

  it("lets a long url break anywhere", () => {
    render(<SystemStorage {...sampleStorage} />);

    expect(screen.getByText(sampleStorage.url)).toHaveClass("break-all");
  });

  it("lets a long backend name break inside its row", () => {
    render(<SystemStorage {...sampleStorage} backend={longBackend} />);

    expect(screen.getByText(longBackend)).toHaveClass("break-all", "max-w-full");
  });

  it("renders like its snapshot", () => {
    const { container } = render(<SystemStorage {...sampleStorage} />);

    expect(container.firstChild).toMatchSnapshot();
  });

  it("renders one stat card per count", () => {
    render(<SystemStorage {...sampleStorage} />);

    const titles = screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
    expect(titles).toEqual(Object.keys(sampleStorage.counts));
    expect(screen.getByText("12")).toBeInTheDocument();
  });

  it("says there are no stored items and keeps the backend line without counts", () => {
    render(<SystemStorage backend="SQLite" url="sqlite:///harp.db" counts={{}} />);

    expect(screen.getByText("No stored items")).toBeInTheDocument();
    expect(screen.getByText("SQLite")).toBeInTheDocument();
    expect(screen.getByText("sqlite:///harp.db")).toBeInTheDocument();
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  });

  it("hides the empty-state icon from assistive technology", () => {
    const { container } = render(<SystemStorage backend="SQLite" url="sqlite:///harp.db" counts={{}} />);

    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it.each([null, undefined])("shows the empty state, not a crash, when counts is %s", (missing) => {
    render(
      <SystemStorage backend="SQLite" url="sqlite:///harp.db" counts={missing as unknown as Record<string, number>} />,
    );

    expect(screen.getByText("No stored items")).toBeInTheDocument();
    expect(screen.getByText("SQLite")).toBeInTheDocument();
  });

  it("does not show the empty state next to counts, a zero count included", () => {
    render(<SystemStorage backend="SQLite" url="sqlite:///harp.db" counts={{ transactions: 0 }} />);

    expect(screen.queryByText("No stored items")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "transactions" })).toBeInTheDocument();
  });
});
