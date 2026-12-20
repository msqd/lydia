import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { FacetResetLink } from "./FacetResetLink";

describe("FacetResetLink", () => {
  it("renders with correct text and icon", () => {
    const onReset = vi.fn();
    const { container } = render(
      <FacetResetLink title="Test Filter" onReset={onReset}>
        reset
      </FacetResetLink>,
    );

    const link = screen.getByRole("button", { name: /reset test filter/i });
    expect(link).toBeInTheDocument();
    expect(link).toHaveTextContent("reset");

    // Check for icon
    const icon = container.querySelector("svg");
    expect(icon).toBeInTheDocument();
    expect(icon).toHaveClass("h-2.5", "w-2.5");
  });

  it("calls onReset when clicked", () => {
    const onReset = vi.fn();
    render(
      <FacetResetLink title="Test Filter" onReset={onReset}>
        reset
      </FacetResetLink>,
    );

    const link = screen.getByRole("button");
    fireEvent.click(link);

    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it("is reached with Tab and resets with Enter or Space", async () => {
    const user = userEvent.setup();
    const onReset = vi.fn();
    render(<FacetResetLink title="Test Filter" onReset={onReset} />);

    await user.tab();
    expect(screen.getByRole("button", { name: "Reset Test Filter" })).toHaveFocus();

    await user.keyboard("{Enter}");
    expect(onReset).toHaveBeenCalledTimes(1);
    await user.keyboard(" ");
    expect(onReset).toHaveBeenCalledTimes(2);
  });

  it("does not submit a form it sits in", () => {
    const onSubmit = vi.fn((event) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <FacetResetLink title="Test Filter" onReset={() => {}} />
      </form>,
    );

    fireEvent.click(screen.getByRole("button"));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("has correct styling classes", () => {
    const onReset = vi.fn();
    render(
      <FacetResetLink title="Test Filter" onReset={onReset}>
        reset
      </FacetResetLink>,
    );

    const link = screen.getByRole("button");
    expect(link).toHaveClass("text-gray-500", "font-normal", "text-[11px]", "hover:text-gray-700", "transition-colors");
  });

  it("has correct aria-label", () => {
    const onReset = vi.fn();
    render(
      <FacetResetLink title="Status" onReset={onReset}>
        reset
      </FacetResetLink>,
    );

    const link = screen.getByRole("button");
    expect(link).toHaveAttribute("aria-label", "Reset Status");
  });

  it("renders custom children text", () => {
    const onReset = vi.fn();
    render(
      <FacetResetLink title="Filters" onReset={onReset}>
        reset all
      </FacetResetLink>,
    );

    const link = screen.getByRole("button");
    expect(link).toHaveTextContent("reset all");
  });
});
