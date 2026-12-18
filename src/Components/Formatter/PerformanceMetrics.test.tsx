import { formatCount, formatFileSize } from "@msqd/lydia/Models/Formatting";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PerformanceMetrics } from "./PerformanceMetrics";

// The snapshot holds formatted text: pin its locale, whatever the machine's.
vi.mock("@msqd/lydia/Models/Formatting", async (importOriginal) => {
  const { pinFormattingLocale } = await import("@msqd/lydia/Models/Formatting.test-utils");
  return pinFormattingLocale(await importOriginal<typeof import("@msqd/lydia/Models/Formatting")>(), "en-US");
});

describe("PerformanceMetrics", () => {
  const data = { lineCount: 120, characterCount: 2048, isVirtualized: true, visibleItemCount: 20 };

  it("shows size and virtualization", () => {
    const { container } = render(<PerformanceMetrics data={data} />);

    expect(screen.getByText(`${formatCount(120)} lines`)).toBeInTheDocument();
    expect(screen.getByText(formatFileSize(2048))).toBeInTheDocument();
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
