/** Attacker-chosen values the tests share: add a new attack string here, and every component tested for it gets it. */

/** Markup that must reach the page as text, never as elements. */
export const HOSTILE_MARKUP: [string, string, string, ...string[]] = [
  "<img src=x onerror=alert(1)>",
  "<script>alert(1)</script>",
  '<img src=x onerror="alert(1)"><script>alert(2)</script>',
  '<script>alert(1)</script><img src=x onerror="alert(1)">',
];

/** Request targets that do not parse, or do not mean what they look like: shown as received. */
export const HOSTILE_REQUEST_TARGETS: [string, ...string[]] = [
  "//[x",
  "http://[::1",
  "//a b/",
  "/static/../../etc/passwd",
  "http://other-host/x?y=1",
];

/** URLs that must never become a link or an image source. */
export const HOSTILE_URLS = [
  "javascript:alert(1)",
  "JavaScript:alert(1)",
  "JaVaScRiPt:alert(1)",
  " javascript:alert(1)",
  "  javascript:alert(1)",
  "java\tscript:alert(1)",
  "java\nscript:alert(1)",
  "data:text/html,<script>alert(1)</script>",
  "data:image/svg+xml,<svg/>",
  "data:image/svg+xml,<svg onload=alert(1)>",
  "vbscript:msgbox(1)",
  "file:///etc/passwd",
];

/** Blank strings, which are no name nor any other text: empty, or only whitespace and C0 controls. */
export const BLANK_NAMES = [
  "",
  "  ",
  "   ",
  "\u00a0",
  "\u0001",
  "\u00a0\u0001",
  "\u0001\u00a0",
  " \u001f ",
  "\t\u0000\n",
  "\r\n",
  "\u1680",
  "\u2028",
  "\u3000",
  "\ufeff",
  " \u00a0\u1680\u2028\u3000\ufeff\u0000\r\n",
];
