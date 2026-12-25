import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";
import type { DateRange, DateRangeSelectorProps } from "./DateRangeSelector";
import { DateRangeSelector } from "./DateRangeSelector";

const meta = {
  title: "Components/Inputs/DateRangeSelector",
  component: DateRangeSelector,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
  argTypes: {
    label: {
      description: "The label text for the date range selector",
      control: "text",
    },
    value: {
      description: "The current date range values",
      control: "object",
    },
    precision: {
      description: "`day` picks inclusive days; `hour` picks a date and time on the hour and shows presets",
      control: "inline-radio",
      options: ["day", "hour"],
    },
    presets: {
      description: "The relative presets to offer, in order",
      control: "check",
      options: ["1h", "24h", "7d", "30d"],
    },
    startDatePlaceholder: {
      description: "Placeholder text for the start date input",
      control: "text",
    },
    endDatePlaceholder: {
      description: "Placeholder text for the end date input",
      control: "text",
    },
    onChange: {
      description: "Callback when date range changes",
      action: "onChange",
    },
    className: {
      description: "Additional CSS classes",
      control: "text",
    },
  },
  args: {
    label: "Date Range",
    startDatePlaceholder: "Start date",
    endDatePlaceholder: "End date",
  },
} satisfies Meta<typeof DateRangeSelector>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithInitialValue: Story = {
  args: {
    value: {
      startDate: "2025-05-01",
      endDate: "2025-05-31",
    },
  },
};

export const WithError: Story = {
  args: {
    value: {
      startDate: "2025-05-31",
      endDate: "2025-05-01",
    },
  },
};

export const WithErrorWithoutLabel: Story = {
  args: {
    ...WithError.args,
    label: undefined,
  },
};

export const WithoutLabel: Story = {
  args: {
    label: undefined,
  },
};

export const WithCustomPlaceholders: Story = {
  args: {
    startDatePlaceholder: "From",
    endDatePlaceholder: "To",
  },
};

export const Interactive: Story = {
  render: (args) => {
    const [dateRange, setDateRange] = useState<DateRange>({
      startDate: "2025-05-01",
      endDate: "2025-05-31",
    });

    return (
      <div className="w-[400px] p-4 flex flex-col gap-4">
        <DateRangeSelector {...args} value={dateRange} onChange={setDateRange} />

        <div className="mt-4 p-3 bg-gray-50 rounded-md">
          <h3 className="text-sm font-medium mb-2">Selected Date Range:</h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col">
              <span className="text-xs text-gray-500">Start Date</span>
              <span className="font-medium">{dateRange.startDate || "-"}</span>
            </div>
            <div className="flex flex-col">
              <span className="text-xs text-gray-500">End Date</span>
              <span className="font-medium">{dateRange.endDate || "-"}</span>
            </div>
          </div>
        </div>
      </div>
    );
  },
  parameters: {
    docs: {
      description: {
        story: "Interactive example showing real-time date range selection.",
      },
    },
  },
};

const ControlledHourSelector = (args: DateRangeSelectorProps & { initial: DateRange }) => {
  const { initial, ...props } = args;
  const [range, setRange] = useState<DateRange>(initial);

  return (
    <div className="w-[400px] max-w-[calc(100vw-2rem)] flex flex-col gap-3">
      <DateRangeSelector {...props} value={range} onChange={setRange} />
      <pre className="p-2 bg-gray-50 rounded-md text-xs overflow-x-auto">{JSON.stringify(range, null, 2)}</pre>
    </div>
  );
};

export const HourPrecision: StoryObj<typeof ControlledHourSelector> = {
  render: (args) => <ControlledHourSelector {...args} />,
  args: {
    precision: "hour",
    startDatePlaceholder: undefined,
    endDatePlaceholder: undefined,
    initial: { startDate: "", endDate: "" },
  },
  parameters: {
    docs: {
      description: {
        story:
          "Opt-in hour precision: presets as one bar of pressed-state toggles, and a `datetime-local` pair under Custom. `from` and `to` are ISO 8601 with the local offset, `[from, to)`.",
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.click(canvas.getByRole("button", { name: "24 h" }));
    await expect(await canvas.findByRole("button", { name: "24 h", pressed: true })).toBeVisible();
    await expect(canvas.queryByLabelText("Start date and time")).not.toBeInTheDocument();

    await userEvent.click(canvas.getByRole("button", { name: "Custom" }));
    await expect(await canvas.findByLabelText("Start date and time")).toBeVisible();
  },
};

export const PresetSelected: StoryObj<typeof ControlledHourSelector> = {
  ...HourPrecision,
  args: {
    ...HourPrecision.args,
    label: "Time range",
    initial: { startDate: "", endDate: "", preset: "24h" },
  },
  play: undefined,
};

export const CustomHourRange: StoryObj<typeof ControlledHourSelector> = {
  ...HourPrecision,
  args: {
    ...HourPrecision.args,
    label: "Time range",
    initial: {
      startDate: "2026-12-05T09:00",
      endDate: "2026-12-05T17:00",
      preset: "custom",
      from: "2026-12-05T09:00:00+01:00",
      to: "2026-12-05T17:00:00+01:00",
    },
  },
  play: undefined,
};

export const CustomPresetList: StoryObj<typeof ControlledHourSelector> = {
  ...HourPrecision,
  args: {
    ...HourPrecision.args,
    presets: ["1h", "7d"],
    initial: { startDate: "", endDate: "", preset: "1h" },
  },
  play: undefined,
};

export const UsageExample: Story = {
  render: (args) => {
    const [dateRange, setDateRange] = useState<DateRange>({
      startDate: "",
      endDate: "",
    });
    const [filters, setFilters] = useState({
      today: false,
      thisWeek: false,
      thisMonth: false,
    });

    const handleFilterChange = (key: keyof typeof filters) => {
      // If enabling this filter, clear other filters and date range
      if (!filters[key]) {
        setFilters({
          today: key === "today",
          thisWeek: key === "thisWeek",
          thisMonth: key === "thisMonth",
        });
        setDateRange({ startDate: "", endDate: "" });
      } else {
        // Just disable the active filter
        setFilters({
          ...filters,
          [key]: false,
        });
      }
    };

    const handleRangeChange = (range: DateRange) => {
      setDateRange(range);
      // Clear quick filters when using custom date range
      if (range.startDate || range.endDate) {
        setFilters({ today: false, thisWeek: false, thisMonth: false });
      }
    };

    return (
      <div className="w-[400px] p-4 bg-white rounded-md shadow-sm">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Filter by Date</h3>

        <div className="mb-4">
          <DateRangeSelector {...args} label="Custom Date Range" value={dateRange} onChange={handleRangeChange} />
        </div>

        <div className="mt-5 space-y-3">
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="today"
              checked={filters.today}
              onChange={() => handleFilterChange("today")}
              className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-600"
            />
            <label htmlFor="today" className="text-sm text-gray-700">
              Today only
            </label>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="this-week"
              checked={filters.thisWeek}
              onChange={() => handleFilterChange("thisWeek")}
              className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-600"
            />
            <label htmlFor="this-week" className="text-sm text-gray-700">
              This week
            </label>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="this-month"
              checked={filters.thisMonth}
              onChange={() => handleFilterChange("thisMonth")}
              className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-600"
            />
            <label htmlFor="this-month" className="text-sm text-gray-700">
              This month
            </label>
          </div>
        </div>

        <div className="mt-6 p-3 bg-gray-50 rounded-md">
          <h4 className="text-sm font-medium mb-2">Active Filter:</h4>
          <div className="text-sm">
            {filters.today && <span className="text-primary-600">Today only</span>}
            {filters.thisWeek && <span className="text-primary-600">This week</span>}
            {filters.thisMonth && <span className="text-primary-600">This month</span>}
            {!filters.today &&
              !filters.thisWeek &&
              !filters.thisMonth &&
              (dateRange.startDate || dateRange.endDate ? (
                <div className="flex flex-col gap-1">
                  <span className="text-primary-600">Custom Range:</span>
                  <div className="flex items-center gap-1 font-medium">
                    <span>{dateRange.startDate || "Any"}</span>
                    <span className="text-gray-500">to</span>
                    <span>{dateRange.endDate || "Any"}</span>
                  </div>
                </div>
              ) : (
                <span className="text-gray-500">No date filter applied</span>
              ))}
          </div>
        </div>
      </div>
    );
  },
  parameters: {
    docs: {
      description: {
        story: "Advanced example showing date range filtering with predefined options.",
      },
    },
  },
};

const LONG_LABEL = "Date range applied to the transactions listed below, in the timezone of the server";
const LONGER_LABEL =
  "Date range applied to the transactions listed below, in the timezone of the server, including the retried and the cancelled ones too";
const INVALID_RANGE: DateRange = { startDate: "2025-05-31", endDate: "2025-05-01" };
const INVALID_HOURS: DateRange = {
  startDate: "2026-12-05T17:00",
  endDate: "2026-12-05T09:00",
  preset: "custom",
  from: "2026-12-05T17:00:00+01:00",
  to: "2026-12-05T09:00:00+01:00",
};
// Equal bounds: "End date and time must be after the start", the longest error.
const EMPTY_HOURS: DateRange = { startDate: "2026-12-05T09:00", endDate: "2026-12-05T09:00", preset: "custom" };

const layoutWidths = [240, 390, 1280] as const;
type Width = (typeof layoutWidths)[number];
/** Block height in px, label lines, error lines. */
type Measure = [height: number, labelLines: number, errorLines: number];

/**
 * Each case's expected measure per container width (16px padding each side), recorded in Chromium, in Lato. At day
 * precision it is that of the 0.10 component, whose label and error shared a flex row; the hour precision heights
 * are those of the one line presets bar and the labelled inputs.
 */
const layoutCases: { name: string; dir?: "rtl"; props: DateRangeSelectorProps; expected: Record<Width, Measure> }[] = [
  {
    name: "short label, error",
    props: { label: "Date Range", value: INVALID_RANGE },
    expected: { 240: [98, 2, 2], 390: [74, 1, 1], 1280: [74, 1, 1] },
  },
  {
    name: "long label, error",
    props: { label: LONG_LABEL, value: INVALID_RANGE },
    expected: { 240: [146, 4, 4], 390: [98, 2, 2], 1280: [74, 1, 1] },
  },
  {
    name: "longer label, error",
    props: { label: LONGER_LABEL, value: INVALID_RANGE },
    expected: { 240: [194, 6, 7], 390: [122, 3, 4], 1280: [74, 1, 1] },
  },
  {
    name: "long label, no error",
    props: { label: LONG_LABEL },
    expected: { 240: [122, 3, 0], 390: [98, 2, 0], 1280: [74, 1, 0] },
  },
  {
    name: "no label, error",
    props: { value: INVALID_RANGE },
    expected: { 240: [66, 0, 1], 390: [66, 0, 1], 1280: [66, 0, 1] },
  },
  { name: "no label, no error", props: {}, expected: { 240: [46, 0, 0], 390: [46, 0, 0], 1280: [46, 0, 0] } },
  {
    name: "hour precision, error",
    props: { label: "Time range", precision: "hour", value: INVALID_HOURS },
    expected: { 240: [248, 2, 2], 390: [224, 1, 1], 1280: [146, 1, 1] },
  },
  {
    name: "longest error, short label",
    props: { label: "Time range", precision: "hour", value: EMPTY_HOURS },
    expected: { 240: [248, 2, 2], 390: [224, 1, 1], 1280: [146, 1, 1] },
  },
  {
    name: "right-to-left, long label, error",
    dir: "rtl",
    props: { label: LONG_LABEL, value: INVALID_RANGE },
    expected: { 240: [146, 4, 4], 390: [98, 2, 2], 1280: [74, 1, 1] },
  },
];

const LayoutCases = () => (
  <div className="flex flex-col gap-8">
    {layoutWidths.map((width) => (
      <div key={width} data-width={width} style={{ width }} className="flex max-w-none flex-col gap-4 bg-white p-4">
        {layoutCases.map(({ name, dir, props }) => (
          <div key={name} data-case={name} dir={dir}>
            <DateRangeSelector startDatePlaceholder="Start date" endDatePlaceholder="End date" {...props} />
          </div>
        ))}
      </div>
    ))}
  </div>
);

const box = (element: Element) => element.getBoundingClientRect();
const lines = (element: Element | null | undefined) =>
  element ? Math.round(box(element).height / Number.parseFloat(getComputedStyle(element).lineHeight)) : 0;

/**
 * The label and the error share one row and shrink together, so a long label wraps beside a wrapping error: block
 * height and line counts match the 0.10 layout at 240px, 390px and 1280px. jsdom does no layout, hence a story.
 */
export const LabelAndErrorRow: StoryObj = {
  render: () => <LayoutCases />,
  parameters: { layout: "fullscreen" },
  play: async ({ canvasElement }) => {
    // Lines depend on the glyph widths: measure in Lato, not in the fallback font.
    await Promise.all([document.fonts.load('500 14px "Lato"'), document.fonts.load('400 12px "Lato"')]);
    for (const width of layoutWidths) {
      for (const { name, dir, props, expected } of layoutCases) {
        const where = `${name} at ${width}px`;
        const cell = canvasElement.querySelector(`[data-width="${width}"] [data-case="${name}"]`) as HTMLElement;
        const fieldset = within(cell).getByRole("group", props.label ? { name: props.label } : {});
        await expect(fieldset.tagName, `${where}: a fieldset`).toBe("FIELDSET");
        const legend = fieldset.querySelector(":scope > legend");
        const label = props.label
          ? [legend, ...Array.from(legend?.querySelectorAll("*") ?? [])].find(
              (node) => node?.textContent === props.label,
            )
          : undefined;
        if (props.label) await expect(label, `${where}: the label sits in the legend`).toBeDefined();
        const errorId = fieldset.querySelector("input")?.getAttribute("aria-describedby");
        const error = errorId ? document.getElementById(errorId) : null;

        const [height, labelLines, errorLines] = expected[width];
        await expect(box(fieldset).height, `${where}: block height`).toBeCloseTo(height, 0);
        await expect(lines(label), `${where}: label lines`).toBe(labelLines);
        await expect(lines(error), `${where}: error lines`).toBe(errorLines);

        const frame = box(fieldset);
        const edge = (part: DOMRect, side: "start" | "end"): [number, number] =>
          (side === "start") === (dir !== "rtl") ? [part.left, frame.left] : [part.right, frame.right];
        if (label) {
          const [at, frameAt] = edge(box(label), "start");
          await expect(at, `${where}: label at the start edge`).toBeCloseTo(frameAt, 0);
        }
        if (error) {
          const [at, frameAt] = edge(box(error), label ? "end" : "start");
          await expect(at, `${where}: error at the ${label ? "end" : "start"} edge`).toBeCloseTo(frameAt, 0);
        }
        if (label && error) {
          const [text, message] = [box(label), box(error)];
          const [start, end] = dir === "rtl" ? [message, text] : [text, message];
          await expect(end.left, `${where}: error beside the label`).toBeGreaterThanOrEqual(start.right - 0.5);
          await expect(message.top, `${where}: one row`).toBeLessThan(text.bottom);
          await expect(text.top, `${where}: one row`).toBeLessThan(message.bottom);
        }
      }
    }
  },
};

const barWidths = [208, 320, 480] as const;

/**
 * The presets are one bar on one line at every width, and the custom inputs stack by the width of the component: two
 * columns need 13rem each. jsdom does no layout, hence a story.
 */
export const BarAndInputsByWidth: StoryObj = {
  render: () => (
    <div className="flex flex-col gap-6 p-4">
      {barWidths.map((width) => (
        <div key={width} data-width={width} style={{ width }}>
          <DateRangeSelector
            label="Date range applied to the transactions listed below"
            precision="hour"
            value={{ preset: "custom", startDate: "2026-12-21T08:00", endDate: "2026-12-22T18:00" }}
          />
        </div>
      ))}
    </div>
  ),
  parameters: { layout: "fullscreen" },
  play: async ({ canvasElement }) => {
    await document.fonts.load('600 14px "Lato"');
    for (const width of barWidths) {
      const cell = within(canvasElement.querySelector(`[data-width="${width}"]`) as HTMLElement);
      const segments = cell.getAllByRole("button");
      const top = segments[0]?.getBoundingClientRect().top;
      for (const segment of segments) {
        await expect(segment.getBoundingClientRect().top, `${width}px: one line`).toBe(top);
        await expect(segment.scrollWidth, `${width}px: nothing cut`).toBeLessThanOrEqual(segment.clientWidth);
      }
      const last = segments.at(-1)?.getBoundingClientRect();
      const frame = segments[0]?.parentElement?.getBoundingClientRect();
      await expect(last?.right, `${width}px: the bar fills`).toBeCloseTo(frame?.right ?? 0, 0);
      await expect(frame?.width, `${width}px: the bar fits`).toBeCloseTo(width, 0);

      const start = cell.getByLabelText("Start date and time").getBoundingClientRect();
      const end = cell.getByLabelText("End date and time").getBoundingClientRect();
      if (width >= 424) await expect(end.left, `${width}px: side by side`).toBeGreaterThan(start.right);
      else await expect(end.top, `${width}px: stacked`).toBeGreaterThan(start.bottom);
    }

    // The focus ring of a segment is drawn over both neighbours.
    const [, second] = within(canvasElement.querySelector('[data-width="208"]') as HTMLElement).getAllByRole("button");
    await userEvent.tab();
    await userEvent.tab();
    await expect(second).toHaveFocus();
    await expect(getComputedStyle(second as Element).zIndex).toBe("20");
  },
};
