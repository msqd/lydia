import { DateRangeSelector } from "@msqd/lydia/Components/Inputs";
import type { DateRange, DateRangeSelectorProps } from "@msqd/lydia/Components/Inputs/DateRangeSelector";
import { readPrecision, readPresets } from "@msqd/lydia/Components/Inputs/DateRangeSelector/presets";
import { Foldable } from "@msqd/lydia/Components/Utilities/Foldable";
import { readDates } from "@msqd/lydia/Models/Filters";
import { emitOrClear, type FacetBaseProps, facetResetAction } from "./facetBase";

const DAY_FIELDS = ["startDate", "endDate"] as const;
const ALL_FIELDS = [...DAY_FIELDS, "preset", "from", "to"] as const;

export interface DateRangeFacetProps extends FacetBaseProps {
  /** `"day"` (default) or `"hour"`, as on `DateRangeSelector`. */
  precision?: DateRangeSelectorProps["precision"];
  /** The relative presets to offer, as on `DateRangeSelector`. */
  presets?: DateRangeSelectorProps["presets"];
  /** Placeholder text for start date input */
  startDatePlaceholder?: string;
  /** Placeholder text for end date input */
  endDatePlaceholder?: string;
}

/**
 * DateRangeFacet component for date range filtering using a date range selector.
 * Allows users to select a start and end date to filter results.
 *
 * With presets or at hour precision, the filter keeps the whole range (`preset`, `from` and `to` included), so that
 * it restores the same selection. Without either, it keeps `startDate` and `endDate` alone.
 *
 * @example
 * ```tsx
 * <DateRangeFacet
 *   name="time"
 *   title="Time Range"
 *   filters={filters}
 *   onFiltersChange={onFiltersChange}
 *   startDatePlaceholder="Start date"
 *   endDatePlaceholder="End date"
 * />
 * ```
 */
export function DateRangeFacet({
  name,
  title,
  filters,
  onFiltersChange,
  defaultOpen = true,
  headingLevel,
  precision,
  presets,
  startDatePlaceholder,
  endDatePlaceholder,
  className,
  ...props
}: DateRangeFacetProps) {
  const withPresets = readPrecision(precision) === "hour" || readPresets(presets, "day").length > 0;
  const fields = withPresets ? ALL_FIELDS : DAY_FIELDS;

  // Handle date range changes
  const handleDateRangeChange = (range: DateRange) => {
    // Only pass non-empty values to avoid validation issues
    const filterValue = Object.fromEntries(
      fields.flatMap((field) => (range[field]?.trim() ? [[field, range[field]]] : [])),
    );

    // If every value is empty, pass undefined to clear the filter
    emitOrClear({ name, onFiltersChange }, filterValue);
  };

  // Get current date range value
  const stored = readDates(filters, name);
  // All of them, even where only the dates are kept: `from` and `to` are what applies, so what is shown.
  const dateRange = { startDate: "", endDate: "", ...stored } as DateRange;

  // A preset alone filters too
  const hasActiveFilters = ALL_FIELDS.some((field) => Boolean(stored[field]));

  const titleAction = facetResetAction({ name, title, onFiltersChange }, hasActiveFilters);

  return (
    <Foldable
      title={title}
      titleAction={titleAction}
      defaultOpen={defaultOpen}
      headingLevel={headingLevel}
      className={className}
      {...props}
    >
      <DateRangeSelector
        aria-label={title}
        value={dateRange}
        precision={precision}
        presets={presets}
        onChange={handleDateRangeChange}
        startDatePlaceholder={startDatePlaceholder}
        endDatePlaceholder={endDatePlaceholder}
      />
    </Foldable>
  );
}
