import { headerKey } from "./headerKey";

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
 * Value of the first header matching `name`, compared case-insensitively.
 *
 * Lookup normalises case because HTTP header names are case-insensitive; display does not,
 * because a recording of what crossed the wire should show the spelling that was used.
 *
 * Raw data may carry anything: an entry with no string `name` is skipped, and `headers` that is
 * not an array is read as empty. A value that cannot be read is absent.
 */
export function findHeader(headers: HttpHeader[] | undefined, name: string): string | undefined {
  const wanted = headerKey(name);
  if (!Array.isArray(headers)) return undefined;
  const found = headers.find((header) => typeof header?.name === "string" && headerKey(header.name) === wanted);
  try {
    return found?.value;
  } catch {
    return undefined;
  }
}
