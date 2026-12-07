// biome-ignore lint/suspicious/noControlCharactersInRegex: the range is the ASCII control characters on purpose
const ASCII_ONLY = /^[\x00-\x7f]*$/;

/**
 * Comparison key of a header name: ASCII letters folded to lower case, nothing else.
 *
 * Header names are ASCII tokens, so folding must not reach beyond ASCII: `toLowerCase` would pair
 * the Kelvin sign (U+212A) with `k`, two names that differ on the wire.
 */
export function headerKey(name: string): string {
  if (ASCII_ONLY.test(name)) return name.toLowerCase();
  let key = "";
  for (let i = 0; i < name.length; i++) {
    const code = name.charCodeAt(i);
    key += code >= 65 && code <= 90 ? String.fromCharCode(code + 32) : name[i];
  }
  return key;
}
