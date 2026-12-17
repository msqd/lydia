import { nonBlank } from "./nonBlank";

const isSize = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

/**
 * Size in bytes of a body: the size the message states when it is a non-negative integer, else the
 * `Content-Length` value when it is made of digits only, else undefined. Anything else counts as absent.
 */
export function bodySize(size: unknown, contentLength: unknown): number | undefined {
  if (isSize(size)) return size;
  const digits = nonBlank(contentLength)?.trim();
  if (digits === undefined || !/^\d+$/.test(digits)) return undefined;
  const parsed = Number(digits);
  return isSize(parsed) ? parsed : undefined;
}
