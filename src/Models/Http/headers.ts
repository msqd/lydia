/**
 * A single header occurrence, as it crossed the wire.
 *
 * Headers are modelled as an ordered sequence rather than a map because HTTP allows a name to
 * repeat and `set-cookie` routinely does. A map would collapse those repeats and lose the order
 * they arrived in.
 */
export interface HttpHeader {
  name: string;
  value: string;
}

/**
 * Comparison key of a header name: ASCII letters folded to lower case, nothing else.
 *
 * Header names are ASCII tokens, so folding must not reach beyond ASCII: `toLowerCase` would pair
 * the Kelvin sign (U+212A) with `k`, two names that differ on the wire.
 */
export function headerKey(name: string): string {
  return name.replace(/[A-Z]/g, (letter) => letter.toLowerCase());
}

/**
 * Value of the first header matching `name`, compared case-insensitively.
 *
 * Lookup normalises case because HTTP header names are case-insensitive; display does not,
 * because a recording of what crossed the wire should show the spelling that was used.
 */
export function findHeader(headers: HttpHeader[] | undefined, name: string): string | undefined {
  const wanted = headerKey(name);
  return headers?.find((header) => headerKey(header.name) === wanted)?.value;
}
