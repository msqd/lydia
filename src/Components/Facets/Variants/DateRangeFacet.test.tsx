import type { Filters } from "@msqd/lydia/Models/Filters";
import { fireEvent, render, screen } from "@testing-library/react";
import { type ComponentProps, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { DateRangeFacet } from "./DateRangeFacet";

const defaultProps = {
  name: "dateRange",
  title: "Date Range",
  filters: {} as Filters,
  onFiltersChange: vi.fn(),
  defaultOpen: true,
};

describe("DateRangeFacet", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders with default props", () => {
    render(<DateRangeFacet {...defaultProps} />);

    expect(screen.getByText("Date Range")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Start date")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("End date")).toBeInTheDocument();
  });

  it("names the date group after its title", () => {
    render(<DateRangeFacet {...defaultProps} />);

    expect(screen.getByRole("group", { name: defaultProps.title })).toContainElement(
      screen.getByPlaceholderText("Start date"),
    );
  });

  it("renders with custom placeholders", () => {
    render(<DateRangeFacet {...defaultProps} startDatePlaceholder="From" endDatePlaceholder="To" />);

    expect(screen.getByPlaceholderText("From")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("To")).toBeInTheDocument();
  });

  it("displays preselected date values", () => {
    const propsWithDates = {
      ...defaultProps,
      filters: {
        dateRange: {
          startDate: "2024-01-01",
          endDate: "2024-01-31",
        },
      },
    };

    render(<DateRangeFacet {...propsWithDates} />);

    const startInput = screen.getByDisplayValue("2024-01-01");
    const endInput = screen.getByDisplayValue("2024-01-31");

    expect(startInput).toBeInTheDocument();
    expect(endInput).toBeInTheDocument();
  });

  it("calls onFiltersChange when start date is changed", () => {
    render(<DateRangeFacet {...defaultProps} />);

    const startInput = screen.getByPlaceholderText("Start date");
    fireEvent.change(startInput, { target: { value: "2024-02-01" } });

    expect(defaultProps.onFiltersChange).toHaveBeenCalledWith("dateRange", {
      startDate: "2024-02-01",
    });
  });

  it("calls onFiltersChange when end date is changed", () => {
    render(<DateRangeFacet {...defaultProps} />);

    const endInput = screen.getByPlaceholderText("End date");
    fireEvent.change(endInput, { target: { value: "2024-02-28" } });

    expect(defaultProps.onFiltersChange).toHaveBeenCalledWith("dateRange", {
      endDate: "2024-02-28",
    });
  });

  it("preserves existing date when changing one field", () => {
    const propsWithStartDate = {
      ...defaultProps,
      filters: {
        dateRange: {
          startDate: "2024-01-01",
          endDate: "",
        },
      },
    };

    render(<DateRangeFacet {...propsWithStartDate} />);

    const endInput = screen.getByPlaceholderText("End date");
    fireEvent.change(endInput, { target: { value: "2024-01-31" } });

    expect(defaultProps.onFiltersChange).toHaveBeenCalledWith("dateRange", {
      startDate: "2024-01-01",
      endDate: "2024-01-31",
    });
  });

  it("can be rendered in closed state", () => {
    render(<DateRangeFacet {...defaultProps} defaultOpen={false} />);

    // The title should still be visible (button), but inputs should be hidden
    expect(screen.getByText("Date Range")).toBeInTheDocument();
    // In Foldable component, closed content is not rendered to DOM
    expect(screen.queryByPlaceholderText("Start date")).not.toBeInTheDocument();
  });

  it("supports custom className", () => {
    const { container } = render(<DateRangeFacet {...defaultProps} className="custom-class" />);
    expect(container.firstChild).toHaveClass("custom-class");
  });

  it("handles empty filter object gracefully", () => {
    render(<DateRangeFacet {...defaultProps} filters={{}} />);

    const startInput = screen.getByPlaceholderText("Start date");
    const endInput = screen.getByPlaceholderText("End date");

    expect(startInput).toHaveValue("");
    expect(endInput).toHaveValue("");
  });

  it("matches snapshot", () => {
    const { container } = render(<DateRangeFacet {...defaultProps} />);
    expect(container.firstChild).toMatchSnapshot();
  });

  it("matches snapshot with selected dates", () => {
    const propsWithDates = {
      ...defaultProps,
      filters: {
        dateRange: {
          startDate: "2024-01-01",
          endDate: "2024-01-31",
        },
      },
    };

    const { container } = render(<DateRangeFacet {...propsWithDates} />);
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
describe("DateRangeFacet in the document outline", () => {
  it("heads its title h5 when nothing says otherwise", () => {
    render(<DateRangeFacet {...defaultProps} />);

    expect(screen.getByRole("heading", { level: 5, name: "Date Range" })).toBeInTheDocument();
  });

  it("heads its title at the level the rail around it says", () => {
    render(<DateRangeFacet {...defaultProps} headingLevel={3} />);

    expect(screen.getByRole("heading", { level: 3, name: "Date Range" })).toBeInTheDocument();
  });
});

describe("DateRangeFacet error", () => {
  it("shows the error when the start is after the end", () => {
    const filters = { dateRange: { startDate: "2024-02-01", endDate: "2024-01-01" } } as Filters;
    render(<DateRangeFacet {...defaultProps} filters={filters} />);

    expect(screen.getByText("Start date cannot be after end date")).toBeInTheDocument();
  });
});

describe("DateRangeFacet presets and hour precision", () => {
  const Controlled = ({
    initial,
    spy,
    ...extra
  }: Partial<ComponentProps<typeof DateRangeFacet>> & { initial?: Filters; spy?: (filters: Filters) => void }) => {
    const [filters, setFilters] = useState<Filters>(initial ?? {});
    spy?.(filters);
    return (
      <DateRangeFacet
        name="time"
        title="Time"
        {...extra}
        filters={filters}
        onFiltersChange={(name, value) => setFilters({ ...filters, [name]: value })}
      />
    );
  };
  const pressed = (name: string) => screen.getByRole("button", { name }).getAttribute("aria-pressed");
  const reset = () => screen.queryByRole("button", { name: /reset/i });
  const start = () => screen.getByLabelText("Start date and time");
  const end = () => screen.getByLabelText("End date and time");

  it("keeps a preset with its bounds in the filters and restores it", () => {
    const spy = vi.fn();
    const first = render(<Controlled precision="hour" spy={spy} />);

    fireEvent.click(screen.getByRole("button", { name: "24 h" }));
    const stored: Filters = spy.mock.lastCall?.[0];
    expect(stored.time).toEqual({
      startDate: expect.any(String),
      endDate: expect.any(String),
      preset: "24h",
      from: expect.any(String),
      to: expect.any(String),
    });
    first.unmount();

    render(<Controlled precision="hour" initial={JSON.parse(JSON.stringify(stored))} />);
    expect(pressed("24 h")).toBe("true");
    expect(reset()).toBeInTheDocument();
  });

  it("round-trips a custom range", () => {
    const spy = vi.fn();
    const first = render(<Controlled precision="hour" spy={spy} />);
    fireEvent.click(screen.getByRole("button", { name: "Custom" }));
    fireEvent.change(start(), { target: { value: "2026-12-21T08:00" } });
    fireEvent.change(end(), { target: { value: "2026-12-22T18:00" } });
    const stored: Filters = spy.mock.lastCall?.[0];
    expect(stored.time).toMatchObject({ preset: "custom", from: expect.any(String), to: expect.any(String) });
    first.unmount();

    render(<Controlled precision="hour" initial={JSON.parse(JSON.stringify(stored))} />);
    expect(pressed("Custom")).toBe("true");
    expect(start()).toHaveValue("2026-12-21T08:00");
    expect(end()).toHaveValue("2026-12-22T18:00");
  });

  it("goes from a preset to a hand-typed date and back", () => {
    const spy = vi.fn();
    render(<Controlled precision="hour" spy={spy} />);

    fireEvent.click(screen.getByRole("button", { name: "7 d" }));
    fireEvent.click(screen.getByRole("button", { name: "Custom" }));
    fireEvent.change(start(), { target: { value: "2020-01-02T03:00" } });
    expect(pressed("7 d")).toBe("false");
    expect(spy.mock.lastCall?.[0].time).toMatchObject({ preset: "custom", startDate: "2020-01-02T03:00" });

    fireEvent.click(screen.getByRole("button", { name: "1 h" }));
    expect(pressed("1 h")).toBe("true");
    expect(spy.mock.lastCall?.[0].time.preset).toBe("1h");
    expect(screen.queryByLabelText("Start date and time")).not.toBeInTheDocument();
  });

  it("keeps an end before the start as typed, without bounds", () => {
    const spy = vi.fn();
    render(<Controlled precision="hour" initial={{ time: { preset: "custom" } }} spy={spy} />);

    fireEvent.change(start(), { target: { value: "2026-12-22T18:00" } });
    fireEvent.change(end(), { target: { value: "2026-12-21T08:00" } });

    expect(spy.mock.lastCall?.[0].time).toEqual({
      startDate: "2026-12-22T18:00",
      endDate: "2026-12-21T08:00",
      preset: "custom",
    });
    expect(screen.getByText("Start date cannot be after end date")).toBeInTheDocument();
  });

  it.each([
    { preset: "24h" },
    { preset: "custom" },
    { from: "2026-12-05T09:00:00+01:00" },
    { to: "2026-12-05T09:00:00+01:00" },
  ])("shows its reset link for %j alone, and clears", (time) => {
    const spy = vi.fn();
    render(<Controlled precision="hour" initial={{ time }} spy={spy} />);

    fireEvent.click(screen.getByRole("button", { name: /reset/i }));

    expect(spy.mock.lastCall?.[0].time).toBeUndefined();
    expect(reset()).not.toBeInTheDocument();
  });

  it("offers presets at day precision and keeps their fields", () => {
    const spy = vi.fn();
    render(<Controlled presets={["7d"]} spy={spy} />);

    fireEvent.click(screen.getByRole("button", { name: "7 d" }));

    expect(spy.mock.lastCall?.[0].time).toMatchObject({ preset: "7d", from: expect.any(String) });
  });

  it("without the new props, emits the two dates alone, whatever the value holds", () => {
    const spy = vi.fn();
    render(<Controlled initial={{ time: { preset: "24h", from: "2026-12-05T09:00:00+01:00" } }} spy={spy} />);

    expect(screen.queryAllByRole("button", { name: /24 h|Custom/ })).toHaveLength(0);
    fireEvent.change(screen.getByLabelText("Start date"), { target: { value: "2026-12-05" } });

    expect(spy.mock.lastCall?.[0].time).toEqual({ startDate: "2026-12-05" });
  });

  it("renders a preset on the server without a date from its zone", () => {
    const html = renderToStaticMarkup(
      <Controlled
        precision="hour"
        initial={{ time: { preset: "24h", from: "2026-12-05T09:00:00+14:00", to: "2026-12-06T09:00:00+14:00" } }}
      />,
    );

    expect(html).toContain('aria-pressed="true"');
    expect(html).not.toContain("2026");
  });

  it.each([
    ["with its dates", { startDate: "2026-12-04T14:00", endDate: "2026-12-05T09:00" }],
    ["as from and to alone", {}],
  ])("without the new props, shows the days of a stored hour range %s, and an edit keeps days", (_name, dates) => {
    const originalTimeZone = process.env.TZ;
    process.env.TZ = "Europe/Paris";
    const spy = vi.fn();
    const time = { ...dates, preset: "custom", from: "2026-12-04T14:00:00+01:00", to: "2026-12-05T09:00:00+01:00" };
    render(<Controlled initial={{ time }} spy={spy} />);

    expect(screen.getByLabelText("Start date")).toHaveValue("2026-12-04");
    expect(screen.getByLabelText("End date")).toHaveValue("2026-12-05");
    fireEvent.change(screen.getByLabelText("End date"), { target: { value: "2026-12-08" } });

    expect(spy.mock.lastCall?.[0].time).toEqual({ startDate: "2026-12-04", endDate: "2026-12-08" });
    process.env.TZ = originalTimeZone;
  });
});
