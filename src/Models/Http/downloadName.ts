import { mediaTypeEssence } from "./mediaType";
import { nonBlank } from "./nonBlank";

/** File extension, without its dot, of the media types a body is commonly saved as. */
export const MEDIA_TYPE_EXTENSIONS: Readonly<Record<string, string>> = {
  "application/gzip": "gz",
  "application/javascript": "js",
  "application/json": "json",
  "application/octet-stream": "bin",
  "application/pdf": "pdf",
  "application/xml": "xml",
  "application/yaml": "yaml",
  "application/zip": "zip",
  "image/avif": "avif",
  "image/bmp": "bmp",
  "image/gif": "gif",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/svg+xml": "svg",
  "image/webp": "webp",
  "image/x-icon": "ico",
  "text/css": "css",
  "text/csv": "csv",
  "text/html": "html",
  "text/plain": "txt",
  "text/xml": "xml",
};

const DEFAULT_EXTENSION = "bin";

/**
 * Types a browser opens as a page or runs as a script from a file of the matching extension. A body of one of
 * them is named as plain text when the server gave no filename, so a captured body never saves as runnable.
 */
const SCRIPTABLE_MEDIA_TYPES: ReadonlySet<string> = new Set([
  "application/ecmascript",
  "application/javascript",
  "application/x-javascript",
  "application/xhtml+xml",
  "image/svg+xml",
  "text/ecmascript",
  "text/html",
  "text/javascript",
]);

function extensionOf(mediaType: unknown): string {
  const type = nonBlank(mediaType);
  if (type === undefined) return DEFAULT_EXTENSION;
  const essence = mediaTypeEssence(type);
  if (SCRIPTABLE_MEDIA_TYPES.has(essence)) return "txt";
  const known = Object.hasOwn(MEDIA_TYPE_EXTENSIONS, essence) ? MEDIA_TYPE_EXTENSIONS[essence] : undefined;
  if (known !== undefined) return known;
  if (essence.endsWith("+json")) return "json";
  if (essence.endsWith("+xml")) return "xml";
  return DEFAULT_EXTENSION;
}

/**
 * The name a body is saved under: the filename the server gave (`Content-Disposition`), else `file` with the
 * extension of its media type, `file.bin` when that is absent or unknown, `file.txt` for a type a browser would
 * open as a page or run as a script (HTML, XHTML, JavaScript, SVG). A filename or media type that is
 * not a string, or is blank, counts as absent.
 */
export function downloadName(filename: unknown, mediaType: unknown): string {
  return nonBlank(filename) ?? `file.${extensionOf(mediaType)}`;
}
