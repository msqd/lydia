const SAFE_PROTOCOLS = new Set(["http:", "https:", "blob:"]);
// What the URL parser strips around a URL: C0 controls (U+0000 to U+001F) and the space.
const URL_PADDING = /^[\u0000-\u0020]+|[\u0000-\u0020]+$/g;

/**
 * The URL when it is safe to use as a link or an image source, else undefined.
 *
 * Only `http`, `https`, `blob` and relative URLs pass: a `javascript:` or `data:` URL in a link would run
 * or render attacker-chosen content. The check parses like a browser does, so `java\tscript:` is refused too.
 * A URL that is empty once its leading and trailing C0 controls and spaces are removed is refused: as an `href` it would link the current page.
 *
 * "Relative" includes protocol-relative URLs (`//host/path`), which point to any host, not only to the
 * same origin.
 */
export function safeUrl(url: string): string | undefined {
  if (url.replace(URL_PADDING, "") === "") return undefined;
  try {
    return SAFE_PROTOCOLS.has(new URL(url, "https://relative.invalid").protocol) ? url : undefined;
  } catch {
    return undefined;
  }
}
