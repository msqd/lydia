import type { FilterMeta, Filters } from "@msqd/lydia/Models/Filters";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { useFacetState } from "../FacetList";
import { SingleChoiceFacet } from "./SingleChoiceFacet";

const defaultOptions: FilterMeta[] = [
  { name: "option1", label: "Option 1", count: 10 },
  { name: "option2", label: "Option 2", count: 5 },
  { name: "option3", label: "Option 3", count: 3 },
];

const defaultProps = {
  name: "testFilter",
  title: "Test Filter",
  filters: {} as Filters,
  onFiltersChange: vi.fn(),
  options: defaultOptions,
  defaultOpen: true,
};

describe("SingleChoiceFacet", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders with default props", () => {
    render(<SingleChoiceFacet {...defaultProps} />);

    expect(screen.getByText("Test Filter")).toBeInTheDocument();
    expect(screen.getByText("Option 1")).toBeInTheDocument();
    expect(screen.getByText("10")).toBeInTheDocument();
    expect(screen.getByText("Option 2")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByText("Option 3")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
  });

  it("renders radio buttons for each option", () => {
    render(<SingleChoiceFacet {...defaultProps} />);

    const radioButtons = screen.getAllByRole("radio");
    expect(radioButtons).toHaveLength(3);

    // All radio buttons should have the same name (for grouping)
    radioButtons.forEach((radio) => {
      expect(radio).toHaveAttribute("name", "testFilter");
    });
  });

  it("no options are selected by default", () => {
    render(<SingleChoiceFacet {...defaultProps} />);

    const radioButtons = screen.getAllByRole("radio");
    radioButtons.forEach((radio) => {
      expect(radio).not.toBeChecked();
    });
  });

  it("displays selected option correctly", () => {
    const propsWithSelection = {
      ...defaultProps,
      filters: {
        testFilter: "option2",
      },
    };

    render(<SingleChoiceFacet {...propsWithSelection} />);

    const radioButtons = screen.getAllByRole("radio");
    expect(radioButtons[0]).not.toBeChecked(); // option1
    expect(radioButtons[1]).toBeChecked(); // option2
    expect(radioButtons[2]).not.toBeChecked(); // option3
  });

  it("calls onFiltersChange when option is selected", () => {
    render(<SingleChoiceFacet {...defaultProps} />);

    const firstRadio = screen.getAllByRole("radio")[0]!;
    fireEvent.click(firstRadio);

    expect(defaultProps.onFiltersChange).toHaveBeenCalledWith("testFilter", "option1");
  });

  it("calls onFiltersChange when different option is selected", () => {
    const propsWithSelection = {
      ...defaultProps,
      filters: {
        testFilter: "option1",
      },
    };

    render(<SingleChoiceFacet {...propsWithSelection} />);

    const thirdRadio = screen.getAllByRole("radio")[2]!;
    fireEvent.click(thirdRadio);

    expect(defaultProps.onFiltersChange).toHaveBeenCalledWith("testFilter", "option3");
  });

  it("uses fallback name when option name is NULL and no label provided", () => {
    const optionsWithNull: FilterMeta[] = [
      { name: "NULL", count: 5 }, // No label provided
      { name: "option1", label: "Option 1", count: 10 },
    ];

    render(<SingleChoiceFacet {...defaultProps} options={optionsWithNull} fallbackName="No Value" />);

    expect(screen.getByText("No Value")).toBeInTheDocument();
  });

  it("uses label when available, otherwise uses name", () => {
    const optionsWithMixedLabels: FilterMeta[] = [
      { name: "opt1", label: "Custom Label 1", count: 5 },
      { name: "opt2", count: 3 }, // No label
    ];

    render(<SingleChoiceFacet {...defaultProps} options={optionsWithMixedLabels} />);

    expect(screen.getByText("Custom Label 1")).toBeInTheDocument();
    expect(screen.getByText("opt2")).toBeInTheDocument();
  });

  it("can be rendered in closed state", () => {
    render(<SingleChoiceFacet {...defaultProps} defaultOpen={false} />);

    expect(screen.getByText("Test Filter")).toBeInTheDocument();
    // When closed, the radio buttons should not be visible
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
  });

  it("supports custom className", () => {
    const { container } = render(<SingleChoiceFacet {...defaultProps} className="custom-class" />);
    expect(container.firstChild).toHaveClass("custom-class");
  });

  it("handles empty options array", () => {
    render(<SingleChoiceFacet {...defaultProps} options={[]} />);

    expect(screen.getByText("Test Filter")).toBeInTheDocument();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
  });

  it("handles single option", () => {
    const singleOption: FilterMeta[] = [{ name: "only", label: "Only Option", count: 1 }];

    render(<SingleChoiceFacet {...defaultProps} options={singleOption} />);

    const radio = screen.getByRole("radio");
    expect(radio).toBeInTheDocument();
    expect(screen.getByText("Only Option")).toBeInTheDocument();
  });

  it("matches snapshot", () => {
    const { container } = render(<SingleChoiceFacet {...defaultProps} />);
    expect(container.firstChild).toMatchSnapshot();
  });

  it("matches snapshot with selection", () => {
    const propsWithSelection = {
      ...defaultProps,
      filters: {
        testFilter: "option2",
      },
    };

    const { container } = render(<SingleChoiceFacet {...propsWithSelection} />);
    expect(container.firstChild).toMatchSnapshot();
  });

  it("groups the options under the facet title", () => {
    render(<SingleChoiceFacet {...defaultProps} />);

    // The title renders on the disclosure button, so it names the button and
    // nothing else. Without a named group around the options a screen reader
    // announces "Option 1, radio button, 1 of 3" and never says what is being
    // chosen.
    const group = screen.getByRole("radiogroup", { name: "Test Filter" });
    expect(within(group).getAllByRole("radio")).toHaveLength(3);
  });
});

/*
 * A facet has to be able to say where its title sits.
 *
 * `Foldable` takes a `headingLevel` and defaults it to `h5`; a facet wraps a
 * `Foldable` and, until now, did not pass it on. So a rail headed `h2` produced
 * `h2` then `h5` -- two levels skipped, which is WCAG 1.3.1 and which axe
 * reports as `heading-order` -- and the consumer had nothing to pass to fix it.
 * The prop existed one layer down and was unreachable.
 */
describe("SingleChoiceFacet in the document outline", () => {
  it("heads its title h5 when nothing says otherwise", () => {
    render(<SingleChoiceFacet {...defaultProps} />);

    expect(screen.getByRole("heading", { level: 5, name: "Test Filter" })).toBeInTheDocument();
  });

  it("heads its title at the level the rail around it says", () => {
    render(<SingleChoiceFacet {...defaultProps} headingLevel={3} />);

    expect(screen.getByRole("heading", { level: 3, name: "Test Filter" })).toBeInTheDocument();
  });
});

describe("SingleChoiceFacet, more options than the cap", () => {
  const many = (length: number): FilterMeta[] => Array.from({ length }, (_, index) => ({ name: `v${index + 1}` }));
  const names = () => screen.queryAllByRole<HTMLInputElement>("radio").map((radio) => radio.value);
  const radio = (name: string) => screen.getByRole("radio", { name });
  const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => `v${from + index}`);

  function Harness({ chosen, maxOptions, options = many(40) }: HarnessProps) {
    const { filters, handleFilterChange } = useFacetState(chosen ? { sort: chosen } : {});
    return (
      <>
        <SingleChoiceFacet
          name="sort"
          title="Sort"
          filters={filters}
          onFiltersChange={handleFilterChange}
          options={options}
          maxOptions={maxOptions}
        />
        <button type="button">after</button>
      </>
    );
  }

  interface HarnessProps {
    chosen?: string;
    maxOptions?: number | null;
    options?: FilterMeta[];
  }

  it("shows the chosen option first, then 15, then 15 more at each click", () => {
    render(<Harness chosen="v30" />);
    expect(names()).toEqual(["v30", ...range(1, 15)]);
    expect(screen.getByText("16 of 40 shown")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show 15 more (24 remaining) in Sort" }));
    expect(names()).toEqual(["v30", ...range(1, 29), "v31"]);
    expect(document.activeElement).toBe(radio("v16"));
  });

  it("keeps the order of a list at the cap, with no control", () => {
    render(<Harness chosen="v9" options={many(15)} />);
    expect(names()).toEqual(range(1, 15));
    expect(screen.queryByRole("button", { name: /^Show / })).not.toBeInTheDocument();
    expect(screen.queryByText(/shown/)).not.toBeInTheDocument();
  });

  it.each([
    ["missing", undefined, 15],
    ["null", null, 15],
    ["NaN", Number.NaN, 15],
    ["zero", 0, 15],
    ["negative", -3, 15],
    ["a string", "5", 15],
    ["a decimal", 5.9, 5],
    ["Infinity", Number.POSITIVE_INFINITY, 40],
  ])("reads maxOptions that is %s", (_, maxOptions, rows) => {
    render(<Harness maxOptions={maxOptions as number} />);
    expect(names()).toHaveLength(rows);
  });

  it("draws no row for a chosen value that is not an option", () => {
    render(<Harness chosen="gone" />);
    expect(names()).toEqual(range(1, 15));
  });

  it("lets the arrows walk down the list, and moves the chosen row once the focus has left", async () => {
    const user = userEvent.setup();
    render(<Harness chosen="v1" />);
    radio("v1").focus();
    await user.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");
    expect(radio("v4")).toBeChecked();
    expect(document.activeElement).toBe(radio("v4"));
    expect(names()).toEqual(range(1, 16));
    await user.tab();
    // On the control: still in the facet, so nothing moves under the pointer or the next Tab
    expect(names()).toEqual(range(1, 16));
    await user.tab();
    expect(names()).toEqual(["v4", ...range(1, 3), ...range(5, 16)]);
  });

  it("moves a row picked with Space to the top, the focus on it", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    radio("v10").focus();
    await user.keyboard(" ");
    expect(names()[0]).toBe("v10");
    expect(document.activeElement).toBe(radio("v10"));
  });

  it("orders again after Show more, and when the options change", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Harness chosen="v1" />);
    radio("v1").focus();
    await user.keyboard("{ArrowDown}");
    await user.click(screen.getByRole("button", { name: /^Show / }));
    expect(names()[0]).toBe("v2");

    radio("v2").focus();
    await user.keyboard("{ArrowDown}");
    expect(names()[0]).toBe("v2");
    rerender(<Harness chosen="v1" options={many(41)} />);
    expect(names()[0]).toBe("v1");
  });

  it("draws a value chosen from outside while the rows are held", async () => {
    const user = userEvent.setup();
    const props = { name: "sort", title: "Sort", onFiltersChange: vi.fn(), options: many(40) };
    const { rerender } = render(<SingleChoiceFacet {...props} filters={{ sort: "v1" }} />);
    radio("v1").focus();
    await user.keyboard("{ArrowDown}");
    rerender(<SingleChoiceFacet {...props} filters={{ sort: "v30" }} />);
    expect(names()).toEqual(["v30", ...range(1, 16)]);
  });
});
