import { formatPercent } from "@msqd/lydia/Models/Formatting";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { StatCard } from "./StatCard";

// The assertions read formatted text: pin its locale, whatever the machine's.
vi.mock("@msqd/lydia/Models/Formatting", async (importOriginal) => {
  const { pinFormattingLocale } = await import("@msqd/lydia/Models/Formatting.test-utils");
  return pinFormattingLocale(await importOriginal<typeof import("@msqd/lydia/Models/Formatting")>(), "en-US");
});

describe("StatCard", () => {
  it("renders with required props", () => {
    const { container } = render(<StatCard title="Test Title" value="100" data-testid="stat-card" />);

    const title = screen.getByText("Test Title");
    const value = screen.getByText("100");

    expect(title).toBeInTheDocument();
    expect(value).toBeInTheDocument();
    expect(container).toMatchSnapshot();
  });

  it("renders with unit", () => {
    render(<StatCard title="Test Title" value={42} unit="ms" />);

    const value = screen.getByText("42");
    const unit = screen.getByText("ms");

    expect(value).toBeInTheDocument();
    expect(unit).toBeInTheDocument();
  });

  it("renders with positive trend", () => {
    render(<StatCard title="Test Title" value="100" trend={{ value: 10, direction: "up", label: "vs last week" }} />);

    const trendValue = screen.getByText(formatPercent(0.1));
    const trendLabel = screen.getByText("vs last week");

    expect(trendValue).toBeInTheDocument();
    expect(trendLabel).toBeInTheDocument();
    expect(trendValue.closest("span")).toHaveClass("text-success-700");
  });

  it("renders with negative trend", () => {
    render(<StatCard title="Test Title" value="100" trend={{ value: 5, direction: "down" }} />);

    const trendValue = screen.getByText(formatPercent(0.05));

    expect(trendValue).toBeInTheDocument();
    expect(trendValue.closest("span")).toHaveClass("text-danger-700");
  });

  it("renders with neutral trend", () => {
    render(<StatCard title="Test Title" value="100" trend={{ value: 0, direction: "neutral" }} />);

    const trendValue = screen.getByText(formatPercent(0));

    expect(trendValue).toBeInTheDocument();
    expect(trendValue.closest("span")).toHaveClass("text-gray-500");
  });

  it("applies custom className", () => {
    render(<StatCard title="Test Title" value="100" className="custom-class" data-testid="stat-card" />);

    const container = screen.getByTestId("stat-card");
    expect(container).toHaveClass("custom-class");
    expect(container).toHaveClass("flex");
  });

  it("shows the aside on the title's line, which wraps only then", () => {
    render(<StatCard title="Test Title" value="100" aside={<span>just now</span>} />);

    const row = screen.getByRole("heading").parentElement;
    expect(row).toContainElement(screen.getByText("just now"));
    expect(row).toHaveClass("flex-wrap", "items-start");
  });

  it("keeps the title's line as it was without an aside", () => {
    render(<StatCard title="Test Title" value="100" />);

    expect(screen.getByRole("heading").parentElement).toHaveClass("items-center");
    expect(screen.getByRole("heading").parentElement).not.toHaveClass("flex-wrap");
  });

  it("keeps an aside of 0 in its own element", () => {
    render(<StatCard title="Test Title" value="100" aside={0} />);

    const row = screen.getByRole("heading").parentElement;
    expect(screen.getByText("0").parentElement).toBe(row?.lastElementChild);
    expect([...(row?.childNodes ?? [])].every((node) => node.nodeType === Node.ELEMENT_NODE)).toBe(true);
  });

  it.each([undefined, null, false, true, ""])("has no element for an aside of %j", (aside) => {
    render(<StatCard title="Test Title" value="100" aside={aside} />);

    expect(screen.getByRole("heading").parentElement?.children).toHaveLength(1);
  });

  it("puts the aside after the icon, at the end of the title's line", () => {
    render(<StatCard title="Test Title" value="100" icon={<span>icon</span>} aside={<span>just now</span>} />);

    const end = screen.getByRole("heading").parentElement?.lastElementChild;
    expect(end).toHaveClass("ml-auto");
    expect(end).toHaveTextContent(/^iconjust now$/);
  });
});
