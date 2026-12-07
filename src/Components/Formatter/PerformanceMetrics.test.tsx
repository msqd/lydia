import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { formatFileSize, PerformanceMetrics } from "./PerformanceMetrics";

describe("PerformanceMetrics", () => {
  const data = { lineCount: 120, characterCount: 2048, isVirtualized: true, visibleItemCount: 20 };

  it("shows size and virtualization", () => {
    const { container } = render(<PerformanceMetrics data={data} />);

    expect(screen.getByText("120 lines")).toBeInTheDocument();
    expect(screen.getByText("2 KB")).toBeInTheDocument();
    expect(screen.getByText(/Virtualized/)).toBeInTheDocument();
    expect(container).toMatchSnapshot();
  });

  it("shows the virtualization status in details", () => {
    render(<PerformanceMetrics data={data} showDetails />);

    expect(screen.getByText("Virtual rendering enabled")).toBeInTheDocument();
  });

  it("shows no timing", () => {
    render(<PerformanceMetrics data={data} showDetails />);

    expect(screen.queryByText(/Processed in|Format:|Highlight:/)).not.toBeInTheDocument();
  });
});

describe("formatFileSize", () => {
  it.each([
    [0, "0 B"],
    [1023, "1023 B"],
    [1024, "1 KB"],
    [1024 ** 3, "1 GB"],
    [1024 ** 4, "1 TB"],
    [1.5 * 1024 ** 4, "1.5 TB"],
    [1024 ** 5, "1024 TB"],
    [2 * 1024 ** 5, "2048 TB"],
    [1024 ** 7, `${1024 ** 3} TB`],
  ])("formats %d bytes as %s", (bytes, expected) => {
    expect(formatFileSize(bytes)).toBe(expected);
  });
});
