import { ChevronDownIcon, ChevronRightIcon, XMarkIcon } from "@heroicons/react/16/solid";
import { Checkbox } from "@msqd/lydia/Components/Inputs";
import { Foldable } from "@msqd/lydia/Components/Utilities/Foldable";
import { type FilterMeta, readArray } from "@msqd/lydia/Models/Filters";
import { Fragment, type ReactNode, useId, useState } from "react";
import { twMerge } from "tailwind-merge";
import { FacetCount } from "../FacetCount";
import { countsCaptionOf, DEFAULT_COUNTS_CAPTION, FacetCountsCaption } from "../FacetCountsCaption";
import { FacetInnerLightButton } from "../FacetInnerLightButton";
import { emitOrClear, type FacetBaseProps, facetResetAction } from "./facetBase";
import {
  type FacetOption,
  isCodeTicked,
  isNested,
  type NestedOption,
  type OptionState,
  readSelection,
  toggleCode,
  toggleOption,
  writeSelection,
} from "./nestedValues";
import { useCappedOptions } from "./useCappedOptions";

export type { FacetOption } from "./nestedValues";

export interface MultipleChoiceFacetProps extends FacetBaseProps {
  /**
   * Values this facet can offer, with their counts. Only the consumer knows what exists in the
   * whole result set, so an absent or empty list renders an empty facet rather than a guess.
   *
   * An option with `under` is a class (`"4"`, labelled "4xx") whose codes (`"404"`) hang beneath it. In
   * `filters` a class is chosen whole (`"4"`), as some codes (`"404"`), or as every code but some (`"4"`
   * then `"-404"`). ADR 0002 has the full rules.
   */
  options?: FacetOption[];
  /**
   * How many options show before "Show N more", which adds as many at each click: 15 by default. Ticked options come
   * first in a longer list, always show and are not counted. Missing, `null`, `NaN`, less than 1 or not a number
   * reads as 15, a decimal is floored, and `Infinity` shows every option. Codes under a class are not counted.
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

interface OptionRowProps {
  id: string;
  label: ReactNode;
  count?: number;
  checked: boolean;
  indeterminate?: boolean;
  describedBy?: string;
  /** Long form of the label: a tooltip, and the checkbox's accessible description. */
  description?: string;
  onChange: () => void;
  /** Rendered before the checkbox, such as a disclosure chevron. */
  before?: ReactNode;
  /** Present when "only" saves clicks on this row. */
  onOnly?: () => void;
  className?: string;
}

function OptionRow({
  id,
  label,
  count,
  checked,
  indeterminate,
  describedBy,
  description,
  onChange,
  before,
  onOnly,
  className,
}: OptionRowProps) {
  const descriptionId = `${id}-description`;
  const describedByIds = [description && descriptionId, describedBy].filter(Boolean).join(" ") || undefined;

  return (
    // "only" follows the name and sits outside the label: a label may hold
    // nothing interactive but its own control, and some browsers pass a
    // click on a button inside it to the box. The count is taken out of
    // the flow into the padding on the right (wide enough for 7 digits), so it is one column that
    // "only" appearing, or being absent, cannot shift.
    <div className={twMerge("group relative flex items-center pr-14", className)}>
      {before}
      <Checkbox
        containerProps={{ className: "w-auto min-w-0" }}
        id={id}
        name={id}
        label={
          <span className="block truncate" title={description}>
            {label}
          </span>
        }
        checked={checked}
        indeterminate={indeterminate}
        aria-describedby={describedByIds}
        onChange={onChange}
      />
      {count !== undefined && (
        // A second label of the input: the count still names it and a click on it still ticks it. A flex box with
        // the row's line height, so the count's box is the one it had inside the checkbox's label.
        <label htmlFor={id} className="absolute right-0 top-1/2 -translate-y-1/2 flex leading-6 cursor-pointer">
          <FacetCount count={count} className="tabular-nums" />
        </label>
      )}
      {description && (
        <span id={descriptionId} className="sr-only">
          {description}
        </span>
      )}
      {onOnly && (
        <span className="shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
          <FacetInnerLightButton label="only" handler={onOnly} />
        </span>
      )}
    </div>
  );
}

/**
 * MultipleChoiceFacet component for multi-select filters with "only" buttons.
 * Allows users to select multiple options from a list using checkboxes.
 * A tick narrows to its value; nothing ticked means no filter.
 * An option with `under` nests its codes beneath it (ADR 0002).
 *
 * @example
 * ```tsx
 * <MultipleChoiceFacet
 *   name="status"
 *   title="Status"
 *   filters={filters}
 *   onFiltersChange={onFiltersChange}
 *   options={[
 *     { name: "2xx", label: "2xx Success", count: 756 },
 *     { name: "4xx", label: "4xx Client Error", count: 123 }
 *   ]}
 * />
 * ```
 */
export function MultipleChoiceFacet({
  name,
  title,
  filters,
  onFiltersChange,
  options = [],
  maxOptions,
  fallbackName,
  defaultOpen = true,
  countsCaption = DEFAULT_COUNTS_CAPTION,
  headingLevel,
  className,
  ...props
}: MultipleChoiceFacetProps) {
  const currentValues = readArray(filters, name);
  const selection = readSelection(currentValues, options);
  const hasNested = options.some(isNested);

  // A class starts folded, unless the filter holds a selection for it when its options first arrive, at mount or
  // later. After that the user owns its fold, so options updating never resets it.
  const [seen, setSeen] = useState<string[]>([]);
  const [unfolded, setUnfolded] = useState<string[]>([]);
  const arrived = options.filter((option) => isNested(option) && !seen.includes(option.name));
  if (arrived.length > 0) {
    setSeen([...seen, ...arrived.map((option) => option.name)]);
    setUnfolded([
      ...unfolded,
      ...arrived
        .filter((option) => {
          const state = selection[options.indexOf(option)];
          return state !== undefined && state.kind !== "none";
        })
        .map((option) => option.name),
    ]);
  }
  const fold = (optionName: string, unfold: boolean) =>
    setUnfolded((names) => [...names.filter((other) => other !== optionName), ...(unfold ? [optionName] : [])]);

  /**
   * A tick narrows to a value, and nothing ticked is no filter (ADR 0001).
   *
   * Values are reported in the facet's order, never in click order, so one
   * view has one address. A chosen value the facet no longer offers keeps its
   * place after the offered ones rather than being dropped unseen.
   */
  const setState = (index: number, state: OptionState) => {
    const next = writeSelection(
      selection.map((current, at) => (at === index ? state : current)),
      options,
      currentValues,
    );
    emitOrClear({ name, onFiltersChange }, next);
  };

  const tickOption = (option: FacetOption, index: number, state: OptionState) => {
    const next = toggleOption(state);
    setState(index, next);
    if (isNested(option)) fold(option.name, next.kind === "whole");
  };

  // Ids follow position, not value: values may hold spaces, and two facets may share a `name`.
  const baseId = useId();
  const idOf = (...path: (number | string)[]) => [baseId, ...path].join("-");
  const caption = countsCaptionOf(options, countsCaption);
  const { shown, listProps, control } = useCappedOptions({
    names: options.map((option) => option.name),
    isTicked: (index) => selection[index]?.kind !== "none",
    selection: currentValues.join("\0"),
    maxOptions,
    title,
  });

  const handleOnlyClick = (value: string, id: string) => {
    onFiltersChange(name, [value]);
    // The value narrowed to offers no "only", so the pressed button is about to
    // go, and focus with it to the document (WCAG 2.4.3). Its own checkbox
    // stays, and is where a keyboard user was.
    document.getElementById(id)?.focus();
  };

  /**
   * "only" where it saves clicks: not on the value the filter already is.
   * With nothing chosen it would equal ticking the box.
   */
  const onlyFor = (value: string, id: string) =>
    currentValues.length > 0 && !(currentValues.length === 1 && currentValues[0] === value)
      ? () => handleOnlyClick(value, id)
      : undefined;

  const hasActiveFilters = currentValues.length > 0;

  const titleAction = facetResetAction({ name, title, onFiltersChange }, hasActiveFilters);

  const labelOf = (meta: FilterMeta) => meta.label || (meta.name === "NULL" && fallbackName ? fallbackName : meta.name);

  const renderCodes = (option: NestedOption, index: number, state: OptionState, folded: boolean) => (
    <fieldset id={idOf(index, "codes")} hidden={folded} className="min-w-0 space-y-2 ps-11 pt-2">
      <legend className="sr-only">{labelOf(option)}</legend>
      {option.under.map((code, codeIndex) => (
        <OptionRow
          key={code.name}
          id={idOf(index, codeIndex)}
          label={labelOf(code)}
          description={code.description}
          count={code.count}
          checked={isCodeTicked(state, code.name)}
          onChange={() => setState(index, toggleCode(state, option, code.name))}
          onOnly={onlyFor(code.name, idOf(index, codeIndex))}
        />
      ))}
    </fieldset>
  );

  /**
   * The pressed cross is about to go, and the last one takes the whole line with it. Focus moves to the next
   * cross, or to the class box, before that (WCAG 2.4.3).
   */
  const includeAgain = (
    option: NestedOption,
    index: number,
    excluded: string[],
    state: OptionState,
    code: string,
    at: number,
  ) => {
    const next = at + 1 < excluded.length ? idOf(index, "except", at + 1) : idOf(index);
    document.getElementById(next)?.focus();
    setState(index, toggleCode(state, option, code));
  };

  const renderExcluded = (option: NestedOption, index: number, excluded: string[], state: OptionState) => (
    <div className="flex flex-wrap items-center gap-1 ps-11 pt-1 text-xs text-gray-600">
      <span id={idOf(index, "except")} className="sr-only">
        except {excluded.join(", ")}
      </span>
      <span aria-hidden>except</span>
      {excluded.map((code, at) => (
        <button
          key={code}
          id={idOf(index, "except", at)}
          type="button"
          aria-label={`Include ${code} again`}
          onClick={() => includeAgain(option, index, excluded, state, code, at)}
          className="inline-flex cursor-pointer items-center gap-0.5 rounded bg-gray-100 px-1.5 leading-5 text-gray-800 hover:bg-gray-200"
        >
          {code}
          <XMarkIcon aria-hidden className="h-3 w-3" />
        </button>
      ))}
    </div>
  );

  const renderOption = (index: number) => {
    const option = options[index];
    const state = selection[index];
    if (option === undefined || state === undefined) return null;
    const row = (extra: Partial<OptionRowProps> = {}) => (
      <OptionRow
        id={idOf(index)}
        label={labelOf(option)}
        description={option.description}
        count={option.count}
        checked={state.kind === "whole"}
        onChange={() => tickOption(option, index, state)}
        onOnly={onlyFor(option.name, idOf(index))}
        {...extra}
      />
    );

    if (!isNested(option)) {
      // A flat value lines up with the labels of the classes around it, past their chevrons.
      return <Fragment key={option.name}>{row({ className: hasNested ? "ps-4" : undefined })}</Fragment>;
    }

    const folded = !unfolded.includes(option.name);
    const Chevron = folded ? ChevronRightIcon : ChevronDownIcon;
    const excluded = state.kind === "minus" ? state.excluded : [];
    return (
      <div key={option.name}>
        {row({
          indeterminate: state.kind === "some" || state.kind === "minus",
          describedBy: state.kind === "minus" ? idOf(index, "except") : undefined,
          before: (
            <button
              type="button"
              aria-label={`${labelOf(option)} codes`}
              aria-expanded={!folded}
              aria-controls={idOf(index, "codes")}
              onClick={() => fold(option.name, folded)}
              className="-ms-1 me-1 flex h-6 w-4 shrink-0 cursor-pointer items-center justify-center text-gray-600 hover:text-gray-900"
            >
              <Chevron aria-hidden className="h-4 w-4" />
            </button>
          ),
        })}
        {state.kind === "minus" && renderExcluded(option, index, excluded, state)}
        {renderCodes(option, index, state, folded)}
      </div>
    );
  };

  return (
    <Foldable
      title={title}
      titleAction={titleAction}
      defaultOpen={defaultOpen}
      headingLevel={headingLevel}
      className={className}
      {...props}
    >
      {options.length === 0 && <p className="text-xs text-gray-500 italic">No values</p>}
      {/*
       * The title sits on the disclosure button, so it names the button and
       * nothing else — and these checkboxes do not share a `name` either, so
       * nothing ties them together. Without a name on the group a screen
       * reader announces "Option 1, checkbox, checked" and never says what is
       * being narrowed (WCAG 1.3.1).
       *
       * A `fieldset`, not a `radiogroup`, which is for a single choice. Its
       * `legend` is visually hidden, as the title is already on the button, and
       * `title` is a required string on this component, so the name cannot go
       * undefined.
       */}
      {caption && <FacetCountsCaption id={idOf("caption")}>{caption}</FacetCountsCaption>}
      <fieldset {...listProps} aria-describedby={caption ? idOf("caption") : undefined} className="min-w-0 space-y-2">
        <legend className="sr-only">{title}</legend>
        {shown.map(renderOption)}
      </fieldset>
      {control}
    </Foldable>
  );
}
