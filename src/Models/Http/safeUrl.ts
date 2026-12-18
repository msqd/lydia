import { nonBlank } from "./nonBlank";

const SAFE_PROTOCOLS = new Set(["http:", "https:", "blob:"]);

/**
 * The URL when it is safe to use as a link or an image source, else undefined.
 *
 * Only `http`, `https`, `blob` and relative URLs pass: a `javascript:` or `data:` URL in a link would run
 * or render attacker-chosen content. The check parses like a browser does, so `java\tscript:` is refused too.
 * A URL that is empty once its leading and trailing C0 controls and spaces are removed is refused: as an `href` it would link the current page.
 *
 * "Relative" includes protocol-relative URLs, which point to any host, not only to the same origin. The rule:
 * once the leading and trailing C0 controls and spaces and every tab and newline are removed, a URL whose
 * first two characters are each `/` or `\` takes the host written after them, on `http`, `https` and `file:`
 * pages. `//host/path`, `\\host/path`, `/\host/path`, `\/host/path` and `/<TAB>/host/path` all do.
 */
export function safeUrl(url: string): string | undefined {
  // The URL parser strips C0 controls and spaces around a URL. Raw data may carry a non-string URL: refused like an unsafe one.
  if (nonBlank(url) === undefined) return undefined;
  try {
    return SAFE_PROTOCOLS.has(new URL(url, "https://relative.invalid").protocol) ? url : undefined;
  } catch {
    return undefined;
  }
}
