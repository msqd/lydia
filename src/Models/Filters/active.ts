import type { Filters } from "./types";

/** The fields of a `DateRangeFilter`: an object with one of them is a time range. */
const DATE_RANGE_FIELDS = ["startDate", "endDate", "preset", "from", "to"];

const isSet = (value: unknown) => value !== undefined && value !== null && value !== "";

/**
 * Number of individually selected filter values, counting each bound of a min and max range and each
 * selected choice of a facet. A time range counts as one, whatever fields it holds. An empty selection and
 * an unset bound are not selections, so a facet the user has not touched contributes nothing.
 */
export function countActiveFilters(filters: Filters | undefined): number {
  if (!filters) {
    return 0;
  }

  return Object.values(filters).reduce<number>((count, value) => {
    if (Array.isArray(value)) {
      return count + value.length;
    }

    if (typeof value === "object" && value !== null) {
      const set = Object.values(value).filter(isSet).length;
      return count + (DATE_RANGE_FIELDS.some((field) => field in value) ? Math.min(set, 1) : set);
    }

    return isSet(value) ? count + 1 : count;
  }, 0);
}

/**
 * Whether the user has narrowed the results at all, by a facet or by the search term. Tells an
 * empty result set that matched nothing apart from one that has nothing to show yet.
 */
export function hasActiveFilters(filters: Filters | undefined, search: string | undefined): boolean {
  return countActiveFilters(filters) > 0 || (search ?? "").trim() !== "";
}
