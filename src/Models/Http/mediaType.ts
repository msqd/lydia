import { headerKey } from "./headerKey";

/** How a body is shown, decided by its media type. */
export type MediaTypeKind = "json" | "xml" | "text" | "html" | "image" | "binary";

const TEXT_APPLICATION_TYPES = new Set([
  "application/javascript",
  "application/x-www-form-urlencoded",
  "application/yaml",
]);

/** `type/subtype` of a media type: parameters dropped, ASCII letters folded to lower case. */
export function mediaTypeEssence(mediaType: string): string {
  return headerKey((mediaType.split(";", 1)[0] as string).trim());
}

/**
 * How a body of this media type is shown. Parameters are ignored (`application/json; charset=utf-8` is JSON).
 *
 * The kind only says how to display, never what to execute: `html` is shown as source text, and every
 * `image/*`, SVG included, is meant for an `<img>`, where scripts do not run. Anything unknown is `binary`.
 */
export function mediaTypeKind(mediaType: string): MediaTypeKind {
  const essence = mediaTypeEssence(mediaType);
  const [type, subtype] = essence.split("/");
  if (!type || !subtype) return "binary";

  if (type === "image") return "image";
  if (subtype === "json" || subtype.endsWith("+json")) return "json";
  if (subtype === "xml" || subtype.endsWith("+xml")) return "xml";
  if (essence === "text/html") return "html";
  if (type === "text" || TEXT_APPLICATION_TYPES.has(essence)) return "text";
  return "binary";
}
