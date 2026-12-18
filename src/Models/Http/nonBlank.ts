/**
 * The value when it is a string with something in it, else undefined: raw data may carry anything, and a
 * value that is not a string, or is empty once its C0 controls (U+0000 to U+001F) and spaces are ignored,
 * counts as absent. A scan keeps this linear.
 */
export function nonBlank(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  for (let i = 0; i < value.length; i++) if (value.charCodeAt(i) > 0x20) return value;
  return undefined;
}
