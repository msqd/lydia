import { nonBlank } from "@msqd/lydia/Models/Http/nonBlank";

/**
 * The readers of the optional fields of a transaction, for data no compiler checked: the views, the facets, the filters
 * and the search all read through them, so that they agree on what is absent. A text field with no rule of its own is
 * read with `nonBlank`.
 */

const finiteNumber = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;

/** A status code written as text is no status code. */
export const statusCodeOf = (value: unknown): number | undefined => finiteNumber(value);

/** The measured score. */
export const tpdexOf = (value: unknown): number | undefined => finiteNumber(value);

/** The API name, kept verbatim, when it is one: a text that is not blank, as `nonBlank` reads it. */
export const readApiName = (value: unknown): string | undefined => nonBlank(value);
