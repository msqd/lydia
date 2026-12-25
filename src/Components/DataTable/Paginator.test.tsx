import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { Paginator } from "./Paginator";

describe("Paginator", () => {
  it("renders correctly", () => {
    const { container } = render(<Paginator />);
    expect(container).toMatchSnapshot();
  });

  it("renders without crashing", () => {
    const { getAllByText } = render(<Paginator />);
    const previousButtons = getAllByText("Previous");
    const nextButtons = getAllByText("Next");
    expect(previousButtons.length).toBe(2); // Mobile and desktop view
    expect(nextButtons.length).toBe(2); // Mobile and desktop view
  });

  it("shows correct pagination info", () => {
    render(<Paginator current={2} perPage={10} total={100} />);
    expect(screen.getByText("11")).toBeInTheDocument();
    expect(screen.getByText(/to/)).toBeInTheDocument(); // Use regex to match "to" text
    expect(screen.getByText("20")).toBeInTheDocument();
    expect(screen.getByText(/of/)).toBeInTheDocument(); // Use regex to match "of" text
    expect(screen.getByText("100")).toBeInTheDocument();
    expect(screen.getByText(/results/)).toBeInTheDocument(); // Use regex to match "results" text
  });

  it("reads 0 to 0 of 0 results for an empty list", () => {
    render(<Paginator total={0} />);
    expect(screen.getByText(/Showing/).textContent).toBe("Showing 0 to 0 of 0 results");
  });

  it("clamps the last figure to the total", () => {
    render(<Paginator total={45} perPage={20} current={3} pages={3} />);
    expect(screen.getByText(/Showing/).textContent).toBe("Showing 41 to 45 of 45 results");
  });

  it("renders a single page by default", () => {
    render(<Paginator setPage={vi.fn()} />);
    const nav = screen.getByRole("navigation");
    expect(within(nav).getAllByRole("button", { name: /^\d+$/ })).toHaveLength(1);
  });

  it("renders its controls as buttons, not links", () => {
    render(<Paginator pages={3} setPage={vi.fn()} />);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    for (const button of screen.getAllByRole("button")) {
      expect(button).toHaveAttribute("type", "button");
    }
  });

  it("disables previous on the first page and next on the last", () => {
    const { rerender } = render(<Paginator pages={3} current={1} setPage={vi.fn()} />);
    for (const button of screen.getAllByRole("button", { name: "Previous" })) expect(button).toBeDisabled();
    for (const button of screen.getAllByRole("button", { name: "Next" })) expect(button).toBeEnabled();

    rerender(<Paginator pages={3} current={3} setPage={vi.fn()} />);
    for (const button of screen.getAllByRole("button", { name: "Previous" })) expect(button).toBeEnabled();
    for (const button of screen.getAllByRole("button", { name: "Next" })) expect(button).toBeDisabled();
  });

  it("disables every control without setPage", () => {
    render(<Paginator pages={5} current={3} />);
    for (const button of screen.getAllByRole("button")) expect(button).toBeDisabled();
  });

  it("hides summary when showSummary is false", () => {
    const { container } = render(<Paginator showSummary={false} />);
    expect(container.querySelector(".invisible")).toBeTruthy();
  });

  describe("when Previous button is clicked", () => {
    it("calls setPage with correct value when previous button clicked", () => {
      const setPage = vi.fn();
      const { getAllByText } = render(<Paginator current={2} pages={5} setPage={setPage} />);

      fireEvent.click(getAllByText("Previous")[0]!); // Click the mobile view button
      expect(setPage).toHaveBeenCalledWith(1);
    });
  });

  describe("when Next button is clicked", () => {
    it("calls setPage with correct value when next button clicked", () => {
      const setPage = vi.fn();
      const { getAllByText } = render(<Paginator current={2} pages={5} setPage={setPage} />);

      fireEvent.click(getAllByText("Next")[0]!); // Click the mobile view button
      expect(setPage).toHaveBeenCalledWith(3);
    });
  });

  it("calls setPage with correct value when page number is clicked", () => {
    const setPage = vi.fn();
    const { getByText } = render(<Paginator current={1} pages={5} setPage={setPage} />);

    fireEvent.click(getByText("3"));
    expect(setPage).toHaveBeenCalledWith(3);
  });

  it("renders ellipsis when there are many pages", () => {
    const { getAllByText } = render(<Paginator current={10} pages={50} />);
    const ellipsis = getAllByText("...");
    expect(ellipsis.length).toBeGreaterThan(0);
  });

  it("renders the current page with the primary color background", () => {
    const { getByText } = render(<Paginator current={3} pages={10} />);
    const currentPageElement = getByText("3");
    expect(currentPageElement.className).toContain("bg-primary-600");
  });

  /**
   * Its navigation landmark is named, and a page drawing two of them has to be
   * able to tell them apart: two landmarks both called "Pagination" are one
   * entry twice in a screen reader's list (axe `landmark-unique`).
   */
  it("names its navigation as it is told", () => {
    render(<Paginator label="Pagination, below the list" />);

    expect(screen.getByRole("navigation", { name: "Pagination, below the list" })).toBeInTheDocument();
  });

  it("names it Pagination when not told", () => {
    render(<Paginator />);

    expect(screen.getByRole("navigation", { name: "Pagination" })).toBeInTheDocument();
  });

  it("prefixes its label with the elements named by labelledBy", () => {
    render(
      <>
        <h2 id="title">Errors</h2>
        <Paginator labelledBy="title" label="pagination" />
      </>,
    );

    expect(screen.getByRole("navigation", { name: "Errors pagination" })).toBeInTheDocument();
  });

  it("keeps focus on the same position when the page changes", async () => {
    const user = userEvent.setup();
    const Controlled = () => {
      const [page, setPage] = useState(5);
      return <Paginator current={page} pages={20} setPage={setPage} />;
    };
    render(<Controlled />);

    const sixth = screen.getByRole("button", { name: "6" });
    await user.click(sixth);

    // The window slid by one: the focused button is now the one that reads 7.
    expect(document.activeElement).toBe(sixth);
    expect(sixth).toHaveAccessibleName("7");
  });
});
