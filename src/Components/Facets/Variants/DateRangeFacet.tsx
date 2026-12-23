import { DateRangeSelector } from "@msqd/lydia/Components/Inputs";
import type { DateRange } from "@msqd/lydia/Components/Inputs/DateRangeSelector";
import { Foldable } from "@msqd/lydia/Components/Utilities/Foldable";
import { readDates } from "@msqd/lydia/Models/Filters";
import { emitOrClear, type FacetBaseProps, facetResetAction } from "./facetBase";

export interface DateRangeFacetProps extends FacetBaseProps {
  /** Placeholder text for start date input */
  startDatePlaceholder?: string;
  /** Placeholder text for end date input */
  endDatePlaceholder?: string;
}

/**
 * DateRangeFacet component for date range filtering using a date range selector.
 * Allows users to select a start and end date to filter results.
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
  startDatePlaceholder = "Start date",
  endDatePlaceholder = "End date",
  className,
  ...props
}: DateRangeFacetProps) {
  // Handle date range changes
  const handleDateRangeChange = (range: DateRange) => {
    // Only pass non-empty values to avoid validation issues
    const filterValue: { startDate?: string; endDate?: string } = {};

    if (range.startDate?.trim()) {
      filterValue.startDate = range.startDate;
    }

    if (range.endDate?.trim()) {
      filterValue.endDate = range.endDate;
    }

    // If both values are empty, pass undefined to clear the filter
    emitOrClear({ name, onFiltersChange }, filterValue);
  };

  // Get current date range value
  const dateRangeValue = readDates(filters, name);
  const dateRange: DateRange = {
    startDate: dateRangeValue.startDate || "",
    endDate: dateRangeValue.endDate || "",
  };

  // Check if there are active filters
  const hasActiveFilters = !!(dateRangeValue.startDate || dateRangeValue.endDate);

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
        onChange={handleDateRangeChange}
        startDatePlaceholder={startDatePlaceholder}
        endDatePlaceholder={endDatePlaceholder}
      />
    </Foldable>
  );
}
