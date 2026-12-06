import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { sampleStorage } from "./System.samples";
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

  it("renders one stat card per count", () => {
    render(<SystemStorage {...sampleStorage} />);

    const titles = screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
    expect(titles).toEqual(Object.keys(sampleStorage.counts));
    expect(screen.getByText("12")).toBeInTheDocument();
  });

  it("renders no card without counts", () => {
    render(<SystemStorage backend="SQLite" url="sqlite:///harp.db" counts={{}} />);

    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  });
});
