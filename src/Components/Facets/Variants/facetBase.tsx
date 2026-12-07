import type { FoldableProps } from "@msqd/lydia/Components/Utilities/Foldable";
import type { FilterChangeHandler, Filters } from "@msqd/lydia/Models/Filters";
import type { ComponentProps, ReactNode } from "react";
import { FacetResetLink } from "../FacetResetLink";

/** Props every facet variant takes. Internal: variants extend it, the barrel does not export it. */
export interface FacetBaseProps extends ComponentProps<"div"> {
  /** Filter name/key in the filters object */
  name: string;
  /** Display title for the facet */
  title: string;
  /** Current filter values */
  filters: Filters;
  /** Unified filter change handler */
  onFiltersChange: FilterChangeHandler;
  /** Whether the facet should be open by default */
  defaultOpen?: boolean;
  /**
   * Where the facet's title sits in the document outline, if that is not `h5`.
   *
   * Forwarded to `Foldable`, which draws the title and cannot know what
   * precedes it. A rail headed `h2` whose facets are fixed at `h5` skips two
   * levels, which is WCAG 1.3.1 -- and a consumer had no way to say so, because
   * this component did not pass the prop on.
   */
  headingLevel?: FoldableProps["headingLevel"];
  /** Additional CSS classes */
  className?: string;
}

type FacetTarget = Pick<FacetBaseProps, "name" | "title" | "onFiltersChange">;

/** The "reset" link for a facet's title bar, or nothing when the facet has no active filter. */
export function facetResetAction({ name, title, onFiltersChange }: FacetTarget, active: boolean): ReactNode {
  return active ? (
    <FacetResetLink title={title} onReset={() => onFiltersChange(name, undefined)}>
      reset
    </FacetResetLink>
  ) : undefined;
}

/** Emit an object- or array-valued filter, or clear the filter when it is empty. */
export function emitOrClear<T extends object>(
  { name, onFiltersChange }: Pick<FacetTarget, "name" | "onFiltersChange">,
  value: T,
) {
  onFiltersChange(name, Object.keys(value).length > 0 ? value : undefined);
}
