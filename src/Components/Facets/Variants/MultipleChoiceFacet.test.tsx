import type { FilterMeta, Filters } from "@msqd/lydia/Models/Filters";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { useFacetState } from "../FacetList";
import { MultipleChoiceFacet } from "./MultipleChoiceFacet";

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

describe("MultipleChoiceFacet", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders with default props", () => {
    render(<MultipleChoiceFacet {...defaultProps} />);

    expect(screen.getByText("Test Filter", { ignore: "legend" })).toBeInTheDocument();
    expect(screen.getByText("Option 1")).toBeInTheDocument();
    expect(screen.getByText("10")).toBeInTheDocument();
    expect(screen.getByText("Option 2")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByText("Option 3")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
  });

  /**
   * A tick narrows to a value; it does not exclude one. Ruled in
   * ADR 0001: HARP's inversion, where nothing chosen drew every box
   * ticked and a click stored every other value, is gone. Over a list that
   * grows, storing "every other value" silently excluded the next new one.
   */
  describe("narrowing", () => {
    const changed = () => defaultProps.onFiltersChange.mock.lastCall;

    it("ticks nothing while nothing is chosen", () => {
      render(<MultipleChoiceFacet {...defaultProps} />);

      for (const checkbox of screen.getAllByRole("checkbox")) {
        expect(checkbox).not.toBeChecked();
      }
    });

    it("narrows to the value a tick chooses", () => {
      render(<MultipleChoiceFacet {...defaultProps} />);

      fireEvent.click(screen.getByRole("checkbox", { name: /Option 2/ }));
      expect(changed()).toEqual(["testFilter", ["option2"]]);
    });

    it("widens to a second value, reported in the facet's order", () => {
      render(<MultipleChoiceFacet {...defaultProps} filters={{ testFilter: ["option3"] }} />);

      fireEvent.click(screen.getByRole("checkbox", { name: /Option 1/ }));
      expect(changed()).toEqual(["testFilter", ["option1", "option3"]]);
    });

    it("keeps every value when every box is ticked, rather than meaning all", () => {
      render(<MultipleChoiceFacet {...defaultProps} filters={{ testFilter: ["option1", "option2"] }} />);

      fireEvent.click(screen.getByRole("checkbox", { name: /Option 3/ }));
      expect(changed()).toEqual(["testFilter", ["option1", "option2", "option3"]]);
    });

    it("clears the filter when the last tick is removed", () => {
      render(<MultipleChoiceFacet {...defaultProps} filters={{ testFilter: ["option2"] }} />);

      fireEvent.click(screen.getByRole("checkbox", { name: /Option 2/ }));
      expect(changed()).toEqual(["testFilter", undefined]);
    });

    it("keeps a chosen value the facet no longer offers, after the offered ones", () => {
      render(<MultipleChoiceFacet {...defaultProps} filters={{ testFilter: ["gone", "option2"] }} />);

      fireEvent.click(screen.getByRole("checkbox", { name: /Option 1/ }));
      expect(changed()).toEqual(["testFilter", ["option1", "option2", "gone"]]);
    });

    it("lets a lone option be chosen", () => {
      const lone: FilterMeta[] = [{ name: "only", label: "Only Option", count: 1 }];
      render(<MultipleChoiceFacet {...defaultProps} options={lone} />);

      const checkbox = screen.getByRole("checkbox");
      expect(checkbox).toBeEnabled();
      fireEvent.click(checkbox);
      expect(changed()).toEqual(["testFilter", ["only"]]);
    });

    it("offers no 'only' while nothing is chosen, where it would equal a tick", () => {
      render(<MultipleChoiceFacet {...defaultProps} />);

      expect(screen.queryByRole("button", { name: "only" })).not.toBeInTheDocument();
    });

    it("offers 'only' beside every value but the sole one chosen, and narrows to it", () => {
      render(<MultipleChoiceFacet {...defaultProps} filters={{ testFilter: ["option1", "option2"] }} />);

      const only = screen.getAllByRole("button", { name: "only" });
      expect(only).toHaveLength(3);
      fireEvent.click(only[2]!);
      expect(changed()).toEqual(["testFilter", ["option3"]]);
    });
  });

  it("displays selected filters correctly", () => {
    const propsWithFilters = {
      ...defaultProps,
      filters: {
        testFilter: ["option1", "option2"],
      },
    };

    render(<MultipleChoiceFacet {...propsWithFilters} />);

    const checkboxes = screen.getAllByRole("checkbox");
    expect(checkboxes[0]).toBeChecked(); // option1
    expect(checkboxes[1]).toBeChecked(); // option2
    expect(checkboxes[2]).not.toBeChecked(); // option3
  });

  it("shows reset button in title when filters are applied", () => {
    const propsWithFilters = {
      ...defaultProps,
      filters: {
        testFilter: ["option1"],
      },
    };

    render(<MultipleChoiceFacet {...propsWithFilters} />);

    expect(screen.getByRole("button", { name: "Reset Test Filter" })).toBeInTheDocument();
  });

  it("calls onFiltersChange when reset button is clicked", () => {
    const propsWithFilters = {
      ...defaultProps,
      filters: {
        testFilter: ["option1"],
      },
    };

    render(<MultipleChoiceFacet {...propsWithFilters} />);

    const resetLink = screen.getByRole("button", { name: "Reset Test Filter" });
    fireEvent.click(resetLink);

    expect(defaultProps.onFiltersChange).toHaveBeenCalledWith("testFilter", undefined);
  });

  it("does not show only button for single selected option", () => {
    const propsWithFilters = {
      ...defaultProps,
      filters: {
        testFilter: ["option1"],
      },
    };

    render(<MultipleChoiceFacet {...propsWithFilters} />);

    // Should have 2 "only" buttons (for option2 and option3), not 3
    const onlyButtons = screen.getAllByText("only");
    expect(onlyButtons).toHaveLength(2);
  });

  it("uses fallback name when option name is NULL and no label provided", () => {
    const optionsWithNull: FilterMeta[] = [
      { name: "NULL", count: 5 }, // No label provided
      { name: "option1", label: "Option 1", count: 10 },
    ];

    render(<MultipleChoiceFacet {...defaultProps} options={optionsWithNull} fallbackName="No Value" />);

    expect(screen.getByText("No Value")).toBeInTheDocument();
  });

  it("can be rendered in closed state", () => {
    render(<MultipleChoiceFacet {...defaultProps} defaultOpen={false} />);

    expect(screen.getByText("Test Filter", { ignore: "legend" })).toBeInTheDocument();
    // When closed, the checkboxes should not be visible
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("supports custom className", () => {
    const { container } = render(<MultipleChoiceFacet {...defaultProps} className="custom-class" />);
    expect(container.firstChild).toHaveClass("custom-class");
  });

  it("does not show only button when only one option", () => {
    const singleOption: FilterMeta[] = [{ name: "only", label: "Only Option", count: 1 }];

    render(<MultipleChoiceFacet {...defaultProps} options={singleOption} />);

    expect(screen.queryByText("only")).not.toBeInTheDocument();
  });

  it("matches snapshot", () => {
    const { container } = render(<MultipleChoiceFacet {...defaultProps} />);
    expect(container.firstChild).toMatchSnapshot();
  });

  it("matches snapshot with filters applied", () => {
    const propsWithFilters = {
      ...defaultProps,
      filters: {
        testFilter: ["option1", "option2"],
      },
    };

    const { container } = render(<MultipleChoiceFacet {...propsWithFilters} />);
    expect(container.firstChild).toMatchSnapshot();
  });
  describe("with nothing to offer", () => {
    it("says it has no values rather than showing an empty box", () => {
      // Only the consumer knows what exists in the whole result set. A facet with no options is
      // honest; one that invents options is not, and a silent empty box is neither.
      render(<MultipleChoiceFacet {...defaultProps} options={[]} />);

      expect(screen.getByText("No values")).toBeInTheDocument();
      expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
    });

    it("offers nothing when given no options at all", () => {
      render(<MultipleChoiceFacet {...defaultProps} options={undefined} />);

      expect(screen.getByText("No values")).toBeInTheDocument();
    });
  });

  describe("counts", () => {
    it("shows a count of zero, which is a measurement", () => {
      render(<MultipleChoiceFacet {...defaultProps} options={[{ name: "none", label: "None", count: 0 }]} />);

      expect(screen.getByText("0")).toBeInTheDocument();
    });

    it("shows no count at all when the consumer supplied none", () => {
      // Absence is not zero. Rendering 0 for an unknown count states something the consumer
      // never claimed.
      render(<MultipleChoiceFacet {...defaultProps} options={[{ name: "unknown", label: "Unknown" }]} />);

      expect(screen.getByText("Unknown")).toBeInTheDocument();
      expect(screen.queryByText("0")).not.toBeInTheDocument();
    });
  });

  it("groups the options under the facet title", () => {
    render(<MultipleChoiceFacet {...defaultProps} />);

    // The title renders on the disclosure button, so it names the button and
    // nothing else. These checkboxes do not even share a `name`, so nothing
    // ties them together: without a named group a screen reader announces
    // "Option 1, checkbox, checked" and never says what is being narrowed.
    const group = screen.getByRole("group", { name: "Test Filter" });
    expect(within(group).getAllByRole("checkbox")).toHaveLength(3);
    expect(group.tagName).toBe("FIELDSET");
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
describe("MultipleChoiceFacet in the document outline", () => {
  it("heads its title h5 when nothing says otherwise", () => {
    render(<MultipleChoiceFacet {...defaultProps} />);

    expect(screen.getByRole("heading", { level: 5, name: "Test Filter" })).toBeInTheDocument();
  });

  it("heads its title at the level the rail around it says", () => {
    render(<MultipleChoiceFacet {...defaultProps} headingLevel={3} />);

    expect(screen.getByRole("heading", { level: 3, name: "Test Filter" })).toBeInTheDocument();
  });
});

/**
 * "only" is a button, and a label may hold nothing interactive but its own
 * control: a button inside the checkbox's label is invalid HTML, and some
 * browsers pass a click on it to the box (HTML, the label element).
 */
describe("MultipleChoiceFacet's only button", () => {
  const chosen = { ...defaultProps, filters: { testFilter: ["option1", "option2"] } as Filters };

  it("sits outside every label", () => {
    const { container } = render(<MultipleChoiceFacet {...chosen} />);

    expect(container.querySelectorAll("label button, label a, label [tabindex]")).toHaveLength(0);
    expect(screen.getAllByRole("button", { name: "only" }).length).toBeGreaterThan(0);
  });

  it("narrows to its value without toggling its checkbox", () => {
    const onFiltersChange = vi.fn();
    render(<MultipleChoiceFacet {...chosen} onFiltersChange={onFiltersChange} />);

    fireEvent.click(screen.getAllByRole("button", { name: "only" })[2]!);

    expect(onFiltersChange).toHaveBeenCalledTimes(1);
    expect(onFiltersChange).toHaveBeenCalledWith("testFilter", ["option3"]);
  });

  /**
   * "only" narrows to its value, and the value it narrowed to then offers no
   * "only": the button the keyboard pressed is gone, and focus fell to the
   * document, so the next Tab started again from the top of the page (WCAG
   * 2.4.3). It lands on the value's own checkbox instead.
   */
  it("leaves focus on the value it narrowed to, not on the document", async () => {
    const user = userEvent.setup();
    function Live() {
      const { filters, handleFilterChange } = useFacetState(chosen.filters);
      return <MultipleChoiceFacet {...defaultProps} filters={filters} onFiltersChange={handleFilterChange} />;
    }
    render(<Live />);

    screen.getAllByRole("button", { name: "only" })[2]!.focus();
    await user.keyboard("{Enter}");

    expect(screen.getByRole("checkbox", { name: /Option 3/ })).toHaveFocus();
  });

  describe("descriptions", () => {
    const described: FilterMeta[] = [
      { name: "2", label: "2xx", count: 4, description: "Success" },
      { name: "failure", label: "Failure", count: 1 },
    ];

    it("shows the description as a tooltip on the label", () => {
      render(<MultipleChoiceFacet {...defaultProps} options={described} />);

      expect(screen.getByText("2xx")).toHaveAttribute("title", "Success");
    });

    it("gives the description to assistive technology, without renaming the checkbox", () => {
      render(<MultipleChoiceFacet {...defaultProps} options={described} />);

      const box = screen.getByRole("checkbox", { name: /^2xx/ });
      expect(box).toHaveAccessibleDescription("Success");
      expect(box).toHaveAccessibleName("2xx 4");
    });

    it("adds nothing to a row without a description", () => {
      render(<MultipleChoiceFacet {...defaultProps} options={described} />);

      expect(screen.getByText("Failure")).not.toHaveAttribute("title");
      expect(screen.getByRole("checkbox", { name: /^Failure/ })).not.toHaveAttribute("aria-describedby");
    });
  });

  it("shows nothing selected when the filter holds a string instead of a list", () => {
    // What a URL parser hands over for `?testFilter=option1`
    const filters = { testFilter: "option1" } as unknown as Filters;

    render(<MultipleChoiceFacet {...defaultProps} filters={filters} />);

    expect(screen.getByRole("checkbox", { name: /Option 1/ })).not.toBeChecked();
  });
});

describe("MultipleChoiceFacet, more options than the cap", () => {
  const many = (length: number): FilterMeta[] =>
    Array.from({ length }, (_, index) => ({ name: `v${index + 1}`, count: length - index }));

  const names = () =>
    screen.queryAllByRole("checkbox").map((box) => box.closest(".group")!.querySelector("label")!.textContent);
  const box = (name: string) => screen.getByRole("checkbox", { name: new RegExp(`^${name}\\b`) });
  const more = () => screen.queryByRole("button", { name: /^Show / });
  const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => `v${from + index}`);

  interface HarnessProps {
    options: FilterMeta[];
    ticked?: string[];
    maxOptions?: number | null;
    title?: string;
  }

  function Harness({ options, ticked, maxOptions, title = "Endpoint" }: HarnessProps) {
    const { filters, handleFilterChange } = useFacetState(ticked ? { endpoint: ticked } : {});
    return (
      <MultipleChoiceFacet
        name="endpoint"
        title={title}
        filters={filters}
        onFiltersChange={handleFilterChange}
        options={options}
        maxOptions={maxOptions}
      />
    );
  }

  it("shows 15, then 15 more at each click, and focuses the first new row", () => {
    render(<Harness options={many(40)} />);
    expect(names()).toEqual(range(1, 15));
    expect(screen.getByText("15 of 40 shown")).toHaveAttribute("aria-live", "polite");

    fireEvent.click(screen.getByRole("button", { name: "Show 15 more (25 remaining) in Endpoint" }));
    expect(names()).toEqual(range(1, 30));
    expect(document.activeElement).toBe(box("v16"));
    expect(screen.getByText("30 of 40 shown")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Show 10 more (10 remaining) in Endpoint" }));
    expect(names()).toEqual(range(1, 40));
    expect(document.activeElement).toBe(box("v31"));
    expect(more()).not.toBeInTheDocument();
    expect(screen.getByText("40 of 40 shown")).toBeInTheDocument();
  });

  it("names each control after its facet", () => {
    render(
      <>
        <Harness options={many(40)} />
        <Harness options={many(40)} title="Tags" />
      </>,
    );
    expect(screen.getByRole("button", { name: /in Endpoint$/ })).toHaveTextContent("Show 15 more");
    expect(screen.getByRole("button", { name: /in Tags$/ })).toHaveTextContent("Show 15 more");
  });

  it("draws the ticked options first, in the list's order, and does not count them", () => {
    render(<Harness options={many(40)} ticked={["v30", "v3", "gone"]} />);
    expect(names()).toEqual(["v3", "v30", ...range(1, 2), ...range(4, 16)]);
    expect(screen.getByText("17 of 40 shown")).toBeInTheDocument();
    expect(screen.queryByText("gone")).not.toBeInTheDocument();
  });

  it("shows every ticked option, more of them than the cap included", () => {
    render(<Harness options={many(40)} ticked={range(21, 38)} />);
    expect(names()).toEqual([...range(21, 38), ...range(1, 15)]);
  });

  it("keeps the order of a list at the cap, with no control", () => {
    render(<Harness options={many(15)} ticked={["v9"]} />);
    expect(names()).toEqual(range(1, 15));
    expect(more()).not.toBeInTheDocument();
    expect(screen.queryByText(/shown/)).not.toBeInTheDocument();
  });

  it.each([
    ["missing", undefined, 15],
    ["null", null, 15],
    ["NaN", Number.NaN, 15],
    ["zero", 0, 15],
    ["negative", -3, 15],
    ["negative infinity", Number.NEGATIVE_INFINITY, 15],
    ["below one", 0.5, 15],
    ["a string", "5", 15],
    ["a boolean", true, 15],
    ["an object", { valueOf: () => 5 }, 15],
    ["a number", 5, 5],
    ["a decimal", 5.9, 5],
    ["one", 1, 1],
    ["above the default", 25, 25],
    ["Infinity", Number.POSITIVE_INFINITY, 40],
  ])("reads maxOptions that is %s", (_, maxOptions, rows) => {
    render(<Harness options={many(40)} maxOptions={maxOptions as number} />);
    expect(names()).toHaveLength(rows);
    expect(more() === null).toBe(rows === 40);
  });

  it("floors a decimal at every batch", () => {
    render(<Harness options={many(40)} maxOptions={5.9} />);
    fireEvent.click(screen.getByRole("button", { name: "Show 5 more (35 remaining) in Endpoint" }));
    expect(names()).toHaveLength(10);
    fireEvent.click(screen.getByRole("button", { name: "Show 5 more (30 remaining) in Endpoint" }));
    expect(names()).toHaveLength(15);
  });

  it("orders and pages by maxOptions", () => {
    render(<Harness options={many(12)} ticked={["v9"]} maxOptions={5} />);
    expect(names()).toEqual(["v9", ...range(1, 5)]);
    fireEvent.click(screen.getByRole("button", { name: "Show 5 more (6 remaining) in Endpoint" }));
    expect(names()).toEqual(["v9", ...range(1, 8), "v10", "v11"]);
    expect(document.activeElement).toBe(box("v6"));
  });

  describe("the focus", () => {
    it("follows a row that a tick moves to the top", async () => {
      const user = userEvent.setup();
      render(<Harness options={many(40)} />);
      box("v10").focus();
      await user.keyboard(" ");
      expect(names()).toEqual(["v10", ...range(1, 9), ...range(11, 16)]);
      expect(document.activeElement).toBe(box("v10"));
    });

    it("takes the place of a row that an untick hides", async () => {
      const user = userEvent.setup();
      render(<Harness options={many(40)} ticked={["v30", "v35"]} />);
      box("v35").focus();
      await user.keyboard(" ");
      expect(screen.queryByRole("checkbox", { name: /^v35\b/ })).not.toBeInTheDocument();
      // v30 stays first: the second place is now v1's
      expect(document.activeElement).toBe(box("v1"));
    });

    it("stays on a row that an untick sends back within the cap", async () => {
      const user = userEvent.setup();
      render(<Harness options={many(40)} ticked={["v5"]} />);
      box("v5").focus();
      await user.keyboard(" ");
      expect(names()).toEqual(range(1, 15));
      expect(document.activeElement).toBe(box("v5"));
    });

    it("takes the place of a row hidden by a click that gave no focus", () => {
      render(<Harness options={many(40)} ticked={["v30"]} />);
      fireEvent.click(box("v30"));
      expect(document.activeElement).toBe(box("v1"));
    });

    it("leaves another control its focus after such a click", () => {
      render(
        <>
          <button type="button">elsewhere</button>
          <Harness options={many(40)} ticked={["v30"]} />
        </>,
      );
      screen.getByRole("button", { name: "elsewhere" }).focus();
      fireEvent.click(box("v30"));
      expect(document.activeElement).toBe(screen.getByRole("button", { name: "elsewhere" }));
    });

    it("follows its row when a tick is made while more rows are shown", async () => {
      const user = userEvent.setup();
      render(<Harness options={many(40)} />);
      await user.click(more()!);
      box("v30").focus();
      await user.keyboard(" ");
      expect(names()).toEqual(["v30", ...range(1, 29), "v31"]);
      expect(document.activeElement).toBe(box("v30"));
    });

    const props = {
      name: "endpoint",
      title: "Endpoint",
      filters: {} as Filters,
      onFiltersChange: vi.fn(),
      options: many(40),
    };

    it("stays on the row when the consumer ignores the change", async () => {
      const user = userEvent.setup();
      render(<MultipleChoiceFacet {...props} />);
      box("v10").focus();
      await user.keyboard(" ");
      expect(names()).toEqual(range(1, 15));
      expect(document.activeElement).toBe(box("v10"));
    });

    it.each([
      ["focused", true],
      ["clicked without focus", false],
    ])("is kept when the consumer answers late a row %s", (_, focused) => {
      const filters = { endpoint: ["v30"] };
      const { rerender } = render(<MultipleChoiceFacet {...props} filters={filters} />);
      if (focused) box("v30").focus();
      fireEvent.click(box("v30"));
      rerender(<MultipleChoiceFacet {...props} filters={{ ...filters }} />);
      rerender(<MultipleChoiceFacet {...props} filters={{}} />);
      expect(document.activeElement).toBe(box("v1"));
    });

    it("is not taken from a control it went to before a late answer, nor later", () => {
      const view = (over: Partial<typeof props>) => (
        <>
          <button type="button">elsewhere</button>
          <MultipleChoiceFacet {...props} {...over} />
        </>
      );
      const { rerender } = render(view({ filters: { endpoint: ["v30"] } }));
      const elsewhere = screen.getByRole("button", { name: "elsewhere" });
      fireEvent.click(box("v30"));
      elsewhere.focus();
      rerender(view({}));
      expect(document.activeElement).toBe(elsewhere);
      elsewhere.blur();
      rerender(view({}));
      expect(document.activeElement).toBe(document.body);
    });

    it("takes the place its row moved to, when the options then drop it", async () => {
      const user = userEvent.setup();
      const { rerender } = render(<Harness options={many(40)} />);
      box("v10").focus();
      await user.keyboard(" ");
      expect(names()[0]).toBe("v10");
      rerender(<Harness options={many(40).filter((option) => option.name !== "v10")} />);
      expect(document.activeElement).toBe(box("v1"));
    });

    it("is kept when its row is dropped while the window is not the active one", () => {
      const { rerender } = render(<MultipleChoiceFacet {...props} />);
      box("v3").focus();
      // The window losing the focus: a blur, and the document keeps its active element
      fireEvent.blur(box("v3"));
      rerender(<MultipleChoiceFacet {...props} options={many(40).filter((option) => option.name !== "v3")} />);
      expect(document.activeElement).toBe(box("v4"));
      // Only an empty group takes the focus itself
      expect(screen.getByRole("group", { name: "Endpoint" })).not.toHaveAttribute("tabindex");
    });

    it("is not brought back to a click that was answered long ago", () => {
      const { rerender } = render(<MultipleChoiceFacet {...props} />);
      fireEvent.click(box("v10"));
      rerender(<MultipleChoiceFacet {...props} filters={{ endpoint: ["v10"] }} />);
      rerender(<MultipleChoiceFacet {...props} options={many(5)} />);
      expect(document.activeElement).toBe(document.body);
    });

    it("is not brought back once the user has left the list", () => {
      const { rerender } = render(<MultipleChoiceFacet {...props} />);
      box("v12").focus();
      box("v12").blur();
      rerender(<MultipleChoiceFacet {...props} options={many(5)} />);
      expect(document.activeElement).toBe(document.body);
    });

    it.each([
      ["fewer", many(5), "v5"],
      ["in another order", many(40).reverse(), "v12"],
      ["more", many(80), "v12"],
      ["without the row", many(40).filter((option) => option.name !== "v12"), "v13"],
    ])("is kept when the options become %s", (_, options, focused) => {
      const { rerender } = render(<MultipleChoiceFacet {...props} />);
      fireEvent.click(more()!);
      box("v12").focus();
      rerender(<MultipleChoiceFacet {...props} options={options} />);
      expect(document.activeElement).toBe(box(focused));
    });

    it("keeps the rows asked for when the options change", () => {
      const { rerender } = render(<MultipleChoiceFacet {...props} />);
      fireEvent.click(more()!);
      rerender(<MultipleChoiceFacet {...props} options={many(5)} />);
      rerender(<MultipleChoiceFacet {...props} options={many(80)} />);
      expect(names()).toEqual(range(1, 30));
    });

    it("goes to the group when no option is left", () => {
      const { rerender } = render(<MultipleChoiceFacet {...props} />);
      box("v3").focus();
      rerender(<MultipleChoiceFacet {...props} options={[]} />);
      expect(document.activeElement).toBe(screen.getByRole("group", { name: "Endpoint" }));
    });

    it("stays in the list when the focused control leaves", () => {
      const { rerender } = render(<MultipleChoiceFacet {...props} />);
      more()!.focus();
      rerender(<MultipleChoiceFacet {...props} options={many(8)} />);
      expect(document.activeElement).toBe(box("v8"));
    });

    it.each([
      ["scrolls to a row that moves, focused with the keyboard", true, "v10", 1],
      ["does not scroll to a row that moves, focused with the pointer", false, "v10", 0],
      ["does not scroll to a row that stays", true, "v1", 0],
    ])("%s", async (_, isVisible, name, times) => {
      const user = userEvent.setup();
      render(<Harness options={many(40)} />);
      const target = box(name);
      const scroll = vi.fn();
      target.scrollIntoView = scroll;
      vi.spyOn(target, "matches").mockReturnValue(isVisible);
      target.focus();
      await user.keyboard(" ");
      expect(target).toBeChecked();
      expect(scroll.mock.calls).toEqual(Array(times).fill([{ block: "nearest" }]));
    });

    it("tells apart two options with one label", async () => {
      const user = userEvent.setup();
      const options = many(40).map((option, index) => (index > 19 ? { ...option, label: "same" } : option));
      render(<Harness options={options} />);
      await user.click(more()!);
      const [first, second] = screen.getAllByRole("checkbox", { name: /^same/ }) as [HTMLElement, HTMLElement];
      second.focus();
      await user.keyboard(" ");
      expect(document.activeElement).toBe(second);
      expect(second).toBeChecked();
      expect(first).not.toBeChecked();
      expect(screen.getAllByRole("checkbox")[0]).toBe(second);
    });
  });
});
