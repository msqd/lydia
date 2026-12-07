import type { FilterChangeHandler } from "@msqd/lydia/Models/Filters";
import type {
  DateRangeFacetProps,
  MultipleChoiceFacetProps,
  PerformanceFacetProps,
  SingleChoiceFacetProps,
} from "./index";

/**
 * Each variant takes the shared facet props and keeps its own. Checked by the compiler (`pnpm types`).
 */
declare const onFiltersChange: FilterChangeHandler;
const shared = { name: "n", title: "T", filters: {}, onFiltersChange } as const;

const date = {
  ...shared,
  defaultOpen: false,
  headingLevel: 2,
  className: "c",
  startDatePlaceholder: "s",
  endDatePlaceholder: "e",
} satisfies DateRangeFacetProps;
const performance = {
  ...shared,
  defaultOpen: true,
  headingLevel: 3,
  className: "c",
} satisfies PerformanceFacetProps;
const multiple = {
  ...shared,
  defaultOpen: true,
  headingLevel: 4,
  className: "c",
  options: [{ name: "a", label: "A", count: 1 }],
  fallbackName: "none",
  countsCaption: "",
} satisfies MultipleChoiceFacetProps;
const single = {
  ...shared,
  defaultOpen: true,
  headingLevel: 4,
  className: "c",
  options: [{ name: "a", label: "A", count: 1 }],
  fallbackName: "none",
  countsCaption: "",
} satisfies SingleChoiceFacetProps;

// Variant-only props stay on their variant.
// @ts-expect-error `options` belongs to the choice facets
const noOptions: PerformanceFacetProps = { ...shared, options: [] };
// @ts-expect-error `startDatePlaceholder` belongs to the date range facet
const noPlaceholder: MultipleChoiceFacetProps = { ...shared, startDatePlaceholder: "s" };
// @ts-expect-error the shared props stay required
const noName: DateRangeFacetProps = { title: "T", filters: {}, onFiltersChange };

void [date, performance, multiple, single, noOptions, noPlaceholder, noName];
