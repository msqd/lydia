const SAFE_PROTOCOLS = new Set(["http:", "https:", "blob:"]);

// The URL parser strips C0 controls (U+0000 to U+001F) and the space around a URL; a scan keeps this linear.
function isBlank(url: string): boolean {
  for (let i = 0; i < url.length; i++) if (url.charCodeAt(i) > 0x20) return false;
  return true;
}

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
  if (isBlank(url)) return undefined;
  try {
    return SAFE_PROTOCOLS.has(new URL(url, "https://relative.invalid").protocol) ? url : undefined;
  } catch {
    return undefined;
  }
}
