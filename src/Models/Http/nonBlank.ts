// One character that is neither whitespace as `\s` matches it nor a C0 control. A search for a single character
// class never backtracks, so a long string stays linear to read.
// biome-ignore lint/suspicious/noControlCharactersInRegex: the range is the C0 control characters on purpose
const NOT_BLANK = /[^\s\u0000-\u001f]/;

/**
 * The value, verbatim, when it is a string that is not blank, else undefined: raw data may carry anything.
 *
 * Blank means empty, or only whitespace (Unicode spaces, no-break included, and line terminators) and C0 controls
 * (U+0000 to U+001F), in any mix. Other invisible characters, such as a zero-width space, are not blank. The rule
 * covers only what reads through this function: a `trim()` elsewhere counts a control such as U+0001 as text.
 */
export function nonBlank(value: unknown): string | undefined {
  return typeof value === "string" && NOT_BLANK.test(value) ? value : undefined;
}
