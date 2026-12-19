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
          "Opt-in hour precision: presets as pressed-state chips, and a `datetime-local` pair under Custom. `from` and `to` are ISO 8601 with the local offset, `[from, to)`.",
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
const INVALID_RANGE: DateRange = { startDate: "2025-05-31", endDate: "2025-05-01" };
const INVALID_HOURS: DateRange = {
  startDate: "2026-12-05T17:00",
  endDate: "2026-12-05T09:00",
  preset: "custom",
  from: "2026-12-05T17:00:00+01:00",
  to: "2026-12-05T09:00:00+01:00",
};

const layoutCases: { name: string; props: DateRangeSelectorProps }[] = [
  { name: "short label, error", props: { label: "Date Range", value: INVALID_RANGE } },
  { name: "long label, error", props: { label: LONG_LABEL, value: INVALID_RANGE } },
  { name: "long label, no error", props: { label: LONG_LABEL } },
  { name: "no label, error", props: { value: INVALID_RANGE } },
  { name: "no label, no error", props: {} },
  { name: "hour precision, error", props: { label: "Time range", precision: "hour", value: INVALID_HOURS } },
];

const layoutWidths = [390, 1280];

const LayoutCases = () => (
  <div className="flex flex-col gap-8">
    {layoutWidths.map((width) => (
      <div key={width} data-width={width} style={{ width }} className="flex max-w-none flex-col gap-4 bg-white p-4">
        {layoutCases.map(({ name, props }) => (
          <div key={name} data-case={name}>
            <DateRangeSelector startDatePlaceholder="Start date" endDatePlaceholder="End date" {...props} />
          </div>
        ))}
      </div>
    ))}
  </div>
);

const box = (element: Element) => element.getBoundingClientRect();

/**
 * The label and the error share one row, the label wrapping beside the error whatever its length, and the controls
 * sit under the row (4px, plus 8px above an input). `main` laid them out as a flex row; `getBoundingClientRect` is the only way to see it, jsdom
 * does no layout.
 */
export const LabelAndErrorRow: StoryObj = {
  render: () => <LayoutCases />,
  parameters: { layout: "fullscreen" },
  play: async ({ canvasElement }) => {
    for (const width of layoutWidths) {
      for (const { name, props } of layoutCases) {
        const where = `${name} at ${width}px`;
        const fieldset = canvasElement.querySelector(`[data-width="${width}"] [data-case="${name}"] fieldset`);
        if (!fieldset) throw new Error(`${where}: no fieldset`);
        const legend = fieldset.querySelector("legend");
        const error = fieldset.querySelector("span[id]");
        const frame = box(fieldset);

        const headerBottom = Math.max(legend ? box(legend).bottom : 0, error ? box(error).bottom : 0);
        const controls = fieldset.querySelector("button, input");
        if (controls && (legend || error)) {
          await expect(box(controls).top, `${where}: controls under the row`).toBeCloseTo(
            headerBottom + (controls.matches("button") ? 4 : 12),
            0,
          );
        }

        for (const part of Array.from(fieldset.children).filter((child) => child !== legend && child !== error)) {
          await expect(box(part).width, `${where}: controls span the full width`).toBeCloseTo(frame.width, 0);
        }

        if (legend) await expect(box(legend).left, `${where}: label at the left edge`).toBeCloseTo(frame.left, 0);
        if (legend && error)
          await expect(box(error).right, `${where}: error at the right edge`).toBeCloseTo(frame.right, 0);
        if (legend && error) {
          const [label, message] = [box(legend), box(error)];
          await expect(message.left, `${where}: error beside the label`).toBeGreaterThanOrEqual(label.right - 0.5);
          await expect(message.top, `${where}: one row`).toBeLessThan(label.bottom);
          await expect(label.top, `${where}: one row`).toBeLessThan(message.bottom);
        }
        if (props.label === LONG_LABEL && width === 390) {
          await expect(box(legend as Element).height, `${where}: the label wraps`).toBeGreaterThan(24);
        }
        if (!props.label && error)
          await expect(box(error).left, `${where}: error alone at the left`).toBeCloseTo(frame.left, 0);
      }
    }
  },
};
