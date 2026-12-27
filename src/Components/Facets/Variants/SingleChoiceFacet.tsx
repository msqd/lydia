import { Radio } from "@msqd/lydia/Components/Inputs";
import { Foldable } from "@msqd/lydia/Components/Utilities/Foldable";
import { type FilterMeta, readSingle } from "@msqd/lydia/Models/Filters";
import { useId } from "react";
import { countsCaptionOf, DEFAULT_COUNTS_CAPTION, FacetCountsCaption } from "../FacetCountsCaption";
import { FacetLabel } from "../FacetLabel";
import type { FacetBaseProps } from "./facetBase";
import { useCappedOptions } from "./useCappedOptions";

export interface SingleChoiceFacetProps extends FacetBaseProps {
  /** Available options for the radio filter */
  options: FilterMeta[];
  /**
   * How many options show before "Show N more", which adds as many at each click: 15 by default. The chosen option
   * comes first in a longer list, always shows and is not counted. After an arrow key, it moves there only once the
   * focus leaves the facet. Missing, `null`, `NaN`, less than 1 or not a number reads as 15, a decimal is floored, and
   * `Infinity` shows every option.
   */
  maxOptions?: number | null;
  /** Fallback name to use when option name is "NULL" or similar */
  fallbackName?: string;
  /**
   * Says what the counts are counts of. Counts come from the whole result set, so selecting a value in another facet
   * does not change them, and a number beside a value would otherwise read as "what I would get". The caption
   * describes the option group for a screen reader. Pass an empty string to drop it. Shown only when an option has a
   * count.
   */
  countsCaption?: string;
}

/**
 * SingleChoiceFacet component for single-select filters using radio buttons.
 * Allows users to select only one option from a list.
 *
 * @example
 * ```tsx
 * <SingleChoiceFacet
 *   name="sortBy"
 *   title="Sort By"
 *   filters={filters}
 *   onFiltersChange={onFiltersChange}
 *   options={[
 *     { name: "newest", label: "Newest First", count: undefined },
 *     { name: "oldest", label: "Oldest First", count: undefined }
 *   ]}
 * />
 * ```
 */
export function SingleChoiceFacet({
  name,
  title,
  filters,
  onFiltersChange,
  options,
  maxOptions,
  fallbackName,
  defaultOpen = true,
  countsCaption = DEFAULT_COUNTS_CAPTION,
  headingLevel,
  className,
  ...props
}: SingleChoiceFacetProps) {
  const currentValue = readSingle(filters, name);
  const captionId = useId();
  const caption = countsCaptionOf(options, countsCaption);
  const { shown, listProps, holdOrder, control } = useCappedOptions({
    names: options.map((option) => option.name),
    isTicked: (index) => options[index]?.name === currentValue,
    selection: currentValue ?? "",
    maxOptions,
    title,
  });

  const handleChange = (optionName: string) => {
    onFiltersChange(name, optionName);
  };

  return (
    <Foldable title={title} defaultOpen={defaultOpen} headingLevel={headingLevel} className={className} {...props}>
      {/*
       * The title sits on the disclosure button, so it names the button and
       * nothing else. Without a name on the group itself a screen reader
       * announces "Option 1, radio button, 1 of 3" and never says what is
       * being chosen — the facet's own subject is missing (WCAG 1.3.1).
       *
       * `aria-label` rather than `aria-labelledby`: the button's id is
       * headlessui's and is not exposed, and `title` is a required string on
       * this component, so labelling from it cannot go undefined.
       */}
      {caption && <FacetCountsCaption id={captionId}>{caption}</FacetCountsCaption>}
      <div
        {...listProps}
        onKeyDown={holdOrder}
        role="radiogroup"
        aria-label={title}
        aria-describedby={caption ? captionId : undefined}
        className="space-y-2"
      >
        {shown.map((index) => {
          const option = options[index] as (typeof options)[number];
          const displayName = option.name === "NULL" && fallbackName ? fallbackName : option.name;
          const optionLabel = option.label || displayName;

          return (
            <Radio
              key={option.name}
              id={`${name}-${option.name}`}
              name={name}
              value={option.name}
              label={<FacetLabel name={optionLabel} count={option.count} />}
              checked={currentValue === option.name}
              onChange={() => handleChange(option.name)}
            />
          );
        })}
      </div>
      {control}
    </Foldable>
  );
}
