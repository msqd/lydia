const SAFE_PROTOCOLS = new Set(["http:", "https:", "blob:"]);

/**
 * The URL when it is safe to use as a link or an image source, else undefined.
 *
 * Only `http`, `https`, `blob` and relative URLs pass: a `javascript:` or `data:` URL in a link would run
 * or render attacker-chosen content. The check parses like a browser does, so `java\tscript:` is refused too.
 */
export function safeUrl(url: string): string | undefined {
  try {
    return SAFE_PROTOCOLS.has(new URL(url, "https://relative.invalid").protocol) ? url : undefined;
  } catch {
    return undefined;
  }
}
