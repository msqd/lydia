import { emitOrClear, type FacetBaseProps, facetResetAction } from "@msqd/lydia/Components/Facets/Variants/facetBase";
import { RangeSlider } from "@msqd/lydia/Components/Inputs";
import { Foldable } from "@msqd/lydia/Components/Utilities/Foldable";
import { type RangeFilterMeta, readRange } from "@msqd/lydia/Models/Filters";
import { tpdexScale } from "@msqd/lydia/Models/Tpdex";

const MARK_STEP = 10;

const marks = tpdexScale.map((rating, index) => ({
  value: index * MARK_STEP,
  label: rating.label,
  className: rating.className,
}));

const range: RangeFilterMeta = {
  min: 0,
  max: (tpdexScale.length - 1) * MARK_STEP,
  step: MARK_STEP,
  marks: marks,
};

type SliderValue = { min: number; max: number };
type TpdexBounds = { min?: number; max?: number };

/**
 * Slider positions to tpdex bounds, the ratings under both thumbs included.
 *
 * Marks follow `tpdexScale`, best rating first, so the left thumb bounds the score from above and the
 * right thumb from below. A thumb on the first or last rating of the track sets no bound on that side.
 */
export function sliderToFilter(slider: SliderValue): TpdexBounds {
  const better = tpdexScale[slider.min / MARK_STEP - 1]?.threshold;
  const lower = tpdexScale[slider.max / MARK_STEP]?.threshold;
  return {
    ...(lower !== undefined && { min: lower }),
    ...(better !== undefined && { max: better - 1 }),
  };
}

/** The slider position of the rating that holds a score; the last rating, which has no threshold, holds the rest. */
const markOf = (score: number) =>
  tpdexScale.findIndex((r) => r.threshold === undefined || r.threshold <= score) * MARK_STEP;

/** Tpdex bounds to slider positions: each thumb sits on the rating that holds its bound. */
export function filterToSlider({ min, max }: TpdexBounds): SliderValue {
  return {
    min: max === undefined ? range.min : markOf(max),
    max: min === undefined ? range.max : markOf(min),
  };
}

export type PerformanceFacetProps = FacetBaseProps;

/**
 * PerformanceFacet component for TPDEX performance index filtering using a range slider.
 *
 * Both thumbs are included: on `A+` and `A` they select those two ratings, on one rating that one alone.
 *
 * @example
 * ```tsx
 * <PerformanceFacet
 *   name="tpdex"
 *   title="Performance Index"
 *   filters={filters}
 *   onFiltersChange={onFiltersChange}
 * />
 * ```
 */
export function PerformanceFacet({
  name,
  title,
  filters,
  onFiltersChange,
  defaultOpen = true,
  headingLevel,
  className,
  ...props
}: PerformanceFacetProps) {
  const currentValue = readRange(filters, name);

  const sliderValues = filterToSlider(currentValue);

  const handleChange = ({ min = range.min, max = range.max }: { min?: number; max?: number }) => {
    // A push against the other thumb moves neither: a saved filter keeps its bounds.
    if (min === sliderValues.min && max === sliderValues.max) return;
    emitOrClear({ name, onFiltersChange }, sliderToFilter({ min, max }));
  };

  const hasActiveFilters = currentValue.min !== undefined || currentValue.max !== undefined;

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
      <RangeSlider
        min={range.min}
        max={range.max}
        step={range.step}
        value={sliderValues}
        onChange={handleChange}
        marks={range.marks}
        allowSameValue
        label={title}
        className="mt-4"
      />
    </Foldable>
  );
}
