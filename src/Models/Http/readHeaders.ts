import type { HttpHeader } from "./headers";

export interface ReadHeader extends HttpHeader {
  /** The value has no faithful text: `value` holds the marker, which must not be compared. */
  unreadable: boolean;
}

/** What a value of the forwarded headers with no faithful text shows as. */
export const UNREADABLE_VALUE = "[unreadable value]";

/** Makes `JSON.stringify` throw where it would drop or merge something, such as a function, `NaN` or a `Map`. */
function faithfulJson(_key: string, value: unknown) {
  const kind = typeof value;
  const faithful =
    kind === "object"
      ? value === null || Array.isArray(value) || [Object.prototype, null].includes(Object.getPrototypeOf(value))
      : kind === "string" || kind === "boolean" || Number.isFinite(value);
  if (!faithful) throw new TypeError("no faithful JSON");
  return value;
}

/** The value as text, or `undefined` when it has no faithful one, reading it included. */
function headerText(header: HttpHeader): string | undefined {
  try {
    const value: unknown = header.value;
    if (typeof value === "string") return value;
    if (["number", "bigint", "boolean", "undefined"].includes(typeof value)) return String(value);
    return JSON.stringify(value, faithfulJson);
  } catch {
    return undefined;
  }
}

/**
 * The headers of raw data that can be shown: the objects with a string `name`, their value as text, `marker` when it
 * has none. Anything but an array reads as empty.
 */
export function readHeaders(headers: unknown, marker: string): ReadHeader[] {
  if (!Array.isArray(headers)) return [];
  return headers.flatMap((entry: unknown) => {
    const header = entry as HttpHeader | null | undefined;
    if (typeof header !== "object" || typeof header?.name !== "string") return [];
    const text = headerText(header);
    return [{ name: header.name, value: text ?? marker, unreadable: text === undefined }];
  });
}
