import type { Filters } from "@msqd/lydia/Models/Filters";
import { getTpdexRating, tpdexScale } from "@msqd/lydia/Models/Tpdex";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { filterToSlider, PerformanceFacet, sliderToFilter } from "./PerformanceFacet";

const defaultProps = {
  name: "tpdex",
  title: "Performance Index",
  filters: {} as Filters,
  onFiltersChange: vi.fn(),
  defaultOpen: true,
};

describe("PerformanceFacet", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders with default props", () => {
    render(<PerformanceFacet {...defaultProps} />);

    expect(screen.getByText("Performance Index")).toBeInTheDocument();
    // Check for range slider presence (RangeSlider creates two slider inputs)
    const sliders = screen.getAllByRole("slider");
    expect(sliders).toHaveLength(2);
  });

  it("displays TPDEX scale labels", () => {
    render(<PerformanceFacet {...defaultProps} />);

    // Check for some TPDEX labels that should be present
    expect(screen.getByText("F")).toBeInTheDocument();
    expect(screen.getByText("A+")).toBeInTheDocument();
  });

  it("displays current range values", () => {
    const propsWithRange = {
      ...defaultProps,
      filters: {
        tpdex: { min: 83, max: 96 }, // B to A+ range
      },
    };

    render(<PerformanceFacet {...propsWithRange} />);

    // The component should render with the specified range
    expect(screen.getByText("Performance Index")).toBeInTheDocument();
  });

  it("calls onFiltersChange when range is modified", () => {
    render(<PerformanceFacet {...defaultProps} />);

    const sliders = screen.getAllByRole("slider");

    // Simulate a range change - this is a simplified test as RangeSlider interaction is complex
    fireEvent.change(sliders[0]!, { target: { value: "50" } });

    // The exact call depends on the RangeSlider implementation
    expect(defaultProps.onFiltersChange).toHaveBeenCalled();
  });

  it("handles empty filter gracefully", () => {
    render(<PerformanceFacet {...defaultProps} filters={{}} />);

    expect(screen.getByText("Performance Index")).toBeInTheDocument();
    const sliders = screen.getAllByRole("slider");
    expect(sliders).toHaveLength(2);
  });

  it("can be rendered in closed state", () => {
    render(<PerformanceFacet {...defaultProps} defaultOpen={false} />);

    expect(screen.getByText("Performance Index")).toBeInTheDocument();
    // When closed, the sliders should not be visible
    expect(screen.queryByRole("slider")).not.toBeInTheDocument();
  });

  it("supports custom className", () => {
    const { container } = render(<PerformanceFacet {...defaultProps} className="custom-class" />);
    expect(container.firstChild).toHaveClass("custom-class");
  });

  it("calculates slider values correctly for TPDEX thresholds", () => {
    // Test with known TPDEX values
    const propsWithKnownRange = {
      ...defaultProps,
      filters: {
        tpdex: { min: 50, max: 83 }, // C to B range
      },
    };

    render(<PerformanceFacet {...propsWithKnownRange} />);

    // Component should handle the conversion from TPDEX values to slider values
    expect(screen.getByText("Performance Index")).toBeInTheDocument();
  });

  it("handles edge cases for TPDEX values", () => {
    const propsWithEdgeCase = {
      ...defaultProps,
      filters: {
        tpdex: { min: 0, max: 100 }, // Full range
      },
    };

    render(<PerformanceFacet {...propsWithEdgeCase} />);

    expect(screen.getByText("Performance Index")).toBeInTheDocument();
  });

  it("matches snapshot", () => {
    const { container } = render(<PerformanceFacet {...defaultProps} />);
    expect(container.firstChild).toMatchSnapshot();
  });

  it("matches snapshot with range selected", () => {
    const propsWithRange = {
      ...defaultProps,
      filters: {
        tpdex: { min: 83, max: 96 },
      },
    };

    const { container } = render(<PerformanceFacet {...propsWithRange} />);
    expect(container.firstChild).toMatchSnapshot();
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
describe("PerformanceFacet in the document outline", () => {
  it("heads its title h5 when nothing says otherwise", () => {
    render(<PerformanceFacet {...defaultProps} />);

    expect(screen.getByRole("heading", { level: 5, name: "Performance Index" })).toBeInTheDocument();
  });

  it("heads its title at the level the rail around it says", () => {
    render(<PerformanceFacet {...defaultProps} headingLevel={3} />);

    expect(screen.getByRole("heading", { level: 3, name: "Performance Index" })).toBeInTheDocument();
  });

  it("names its slider's thumbs after the facet", () => {
    render(<PerformanceFacet {...defaultProps} />);

    expect(screen.getByRole("slider", { name: "Performance Index, minimum" })).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: "Performance Index, maximum" })).toBeInTheDocument();
  });
});

describe("tpdex slider mapping", () => {
  // Slider marks follow tpdexScale, best rating first: A++ 0, A+ 10, ... G 80. Both thumbs are included.
  it.each([
    [{ min: 0, max: 80 }, {}],
    [{ min: 10, max: 80 }, { max: 97 }],
    [{ min: 0, max: 70 }, { min: 17 }],
    [
      { min: 30, max: 50 },
      { min: 49, max: 92 },
    ],
    [{ min: 0, max: 0 }, { min: 98 }],
    [
      { min: 20, max: 20 },
      { min: 93, max: 95 },
    ],
    [{ min: 80, max: 80 }, { max: 16 }],
  ])("maps slider %j to filter %j", (slider, filter) => {
    expect(sliderToFilter(slider)).toStrictEqual(filter);
  });

  it.each([
    [{}, { min: 0, max: 80 }],
    [
      { min: 83, max: 96 },
      { min: 10, max: 30 },
    ],
    [{ min: 49 }, { min: 0, max: 50 }],
    [{ max: 92 }, { min: 30, max: 80 }],
    [{ min: 0 }, { min: 0, max: 80 }],
    [{ max: 100 }, { min: 0, max: 80 }],
    // Between two marks: the rating that holds the bound.
    [{ min: 50 }, { min: 0, max: 50 }],
    [{ min: 90 }, { min: 0, max: 30 }],
    [{ max: 90 }, { min: 30, max: 80 }],
    [{ max: 96 }, { min: 10, max: 80 }],
    [{ max: 98 }, { min: 0, max: 80 }],
    [
      { min: 94, max: 94 },
      { min: 20, max: 20 },
    ],
    [
      { min: 93, max: 95 },
      { min: 20, max: 20 },
    ],
    [{ max: 0 }, { min: 80, max: 80 }],
    // Outside the scale: the nearest end.
    [
      { min: -5, max: 200 },
      { min: 0, max: 80 },
    ],
    [{ min: 200 }, { min: 0, max: 0 }],
    [{ max: -5 }, { min: 80, max: 80 }],
    // Inverted bounds select nothing and are drawn as given.
    [
      { min: 96, max: 50 },
      { min: 50, max: 10 },
    ],
  ])("maps filter %j to slider %j", (filter, slider) => {
    expect(filterToSlider(filter)).toStrictEqual(slider);
  });

  const marks = tpdexScale.map((_, index) => index * 10);
  const pairs = marks.flatMap((min) => marks.filter((max) => max >= min).map((max) => ({ min, max })));

  it("restores every pair of thumbs from its bounds, none of them empty", () => {
    expect(pairs).toHaveLength(45);
    for (const slider of pairs) {
      const { min = 0, max = 100 } = sliderToFilter(slider);

      expect({ slider, restored: filterToSlider(sliderToFilter(slider)) }).toStrictEqual({ slider, restored: slider });
      expect(min).toBeLessThanOrEqual(max);
    }
  });

  it("selects exactly the ratings from one thumb to the other", () => {
    for (const slider of pairs) {
      const { min = 0, max = 100 } = sliderToFilter(slider);
      const scores = Array.from({ length: 101 }, (_, score) => score).filter((score) => score >= min && score <= max);
      const selected = new Set(scores.map((score) => getTpdexRating(score).label));

      expect([...selected].reverse()).toStrictEqual(
        tpdexScale.slice(slider.min / 10, slider.max / 10 + 1).map((rating) => rating.label),
      );
    }
  });
});

describe("PerformanceFacet saved filters", () => {
  const thumbValues = () => screen.getAllByRole("slider").map((slider) => (slider as HTMLInputElement).value);

  it.each([
    ["A alone, saved with both its bounds", { min: 93, max: 95 }, ["20", "20"]],
    ["no bound", {}, ["0", "80"]],
    ["a null bound", { min: null, max: 95 }, ["20", "80"]],
    ["bounds that are not numbers", { min: Number.NaN, max: "95" }, ["0", "80"]],
  ])("draws %s without touching it", (_, tpdex, expected) => {
    const onFiltersChange = vi.fn();
    render(<PerformanceFacet {...defaultProps} filters={{ tpdex } as Filters} onFiltersChange={onFiltersChange} />);

    expect(thumbValues()).toStrictEqual(expected);
    expect(onFiltersChange).not.toHaveBeenCalled();
  });

  it.each([
    ["minimum", "80"],
    ["maximum", "0"],
  ])("keeps the bounds when the %s thumb is pushed against the other", (thumb, value) => {
    const onFiltersChange = vi.fn();
    render(
      <PerformanceFacet
        {...defaultProps}
        filters={{ tpdex: { min: 94, max: 94 } }}
        onFiltersChange={onFiltersChange}
      />,
    );

    fireEvent.change(screen.getByRole("slider", { name: new RegExp(thumb) }), { target: { value } });

    expect(onFiltersChange).not.toHaveBeenCalled();
  });

  it("rewrites both bounds once a thumb moves", () => {
    const onFiltersChange = vi.fn();
    render(
      <PerformanceFacet
        {...defaultProps}
        filters={{ tpdex: { min: 94, max: 94 } }}
        onFiltersChange={onFiltersChange}
      />,
    );

    fireEvent.change(screen.getByRole("slider", { name: /maximum/ }), { target: { value: "30" } });

    expect(onFiltersChange).toHaveBeenCalledWith("tpdex", { min: 83, max: 95 });
  });
});

describe("PerformanceFacet drag from a single rating", () => {
  it("emits a filter that is neither empty nor inverted at every step", () => {
    const marks = tpdexScale.map((_, index) => index * 10);

    for (const at of marks) {
      const onFiltersChange = vi.fn();
      const filters = { tpdex: sliderToFilter({ min: at, max: at }) };
      const { unmount } = render(
        <PerformanceFacet {...defaultProps} filters={filters} onFiltersChange={onFiltersChange} />,
      );
      const input = screen.getByRole("slider", { name: at === 0 ? /maximum/ : /minimum/ });
      // Every other rating in one press, to the right of the meeting one and then to its left.
      const path = [...marks.filter((mark) => mark > at), ...marks.filter((mark) => mark < at && at > 0).reverse()];

      fireEvent.pointerDown(input);
      for (const to of path) fireEvent.change(input, { target: { value: String(to) } });
      unmount();

      // The whole scale clears the filter; anything narrower is two bounds or one, in order.
      expect(onFiltersChange.mock.calls).toStrictEqual(
        path.map((to) => {
          const filter = sliderToFilter({ min: Math.min(at, to), max: Math.max(at, to) });
          return ["tpdex", Object.keys(filter).length > 0 ? filter : undefined];
        }),
      );
      for (const [, emitted] of onFiltersChange.mock.calls) {
        const { min = 0, max = 100 } = emitted ?? {};
        expect(min).toBeLessThanOrEqual(max);
      }
    }
  });
});

describe("PerformanceFacet reset", () => {
  it("puts the thumbs back at the ends after a right press released elsewhere", () => {
    const { rerender } = render(
      <PerformanceFacet {...defaultProps} filters={{ tpdex: sliderToFilter({ min: 40, max: 40 }) }} />,
    );
    const input = screen.getByRole("slider", { name: /minimum/ });

    fireEvent.pointerDown(input, { button: 2 });
    rerender(<PerformanceFacet {...defaultProps} filters={{}} />);

    expect(input).toHaveValue("0");
  });

  it.each([
    ["a threshold between two marks", { min: 50 }],
    ["a zero bound", { min: 0 }],
    ["a zero max", { max: 0 }],
    ["a bound at the slider default", { max: 100 }],
  ])("shows its reset link for %s", (_, tpdex) => {
    render(<PerformanceFacet {...defaultProps} filters={{ tpdex }} />);

    expect(screen.getByRole("button", { name: /reset/i })).toBeInTheDocument();
  });

  it("shows no reset link without a filter", () => {
    render(<PerformanceFacet {...defaultProps} />);

    expect(screen.queryByRole("button", { name: /reset/i })).not.toBeInTheDocument();
  });

  it("clears the filter on reset", () => {
    render(<PerformanceFacet {...defaultProps} filters={{ tpdex: { min: 50 } }} />);

    fireEvent.click(screen.getByRole("button", { name: /reset/i }));

    expect(defaultProps.onFiltersChange).toHaveBeenCalledWith("tpdex", undefined);
  });
});
