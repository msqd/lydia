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

// Whitespace as `\s` matches it and C0 controls, in any mix: one test, so no mix escapes both.
// biome-ignore lint/suspicious/noControlCharactersInRegex: the range is the C0 control characters on purpose
const NO_NAME = /^[\s\u0000-\u001f]*$/;

/**
 * The API name, kept verbatim, when it is one: a string with more than whitespace (Unicode spaces, no-break included,
 * and line terminators) and C0 controls (U+0000 to U+001F), in any mix. Other invisible characters, such as a
 * zero-width space, still make a name.
 */
export const readApiName = (value: unknown): string | undefined =>
  typeof value === "string" && !NO_NAME.test(value) ? value : undefined;
