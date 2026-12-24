export interface ReleaseTag {
  version: string;
  prerelease: boolean;
}

const identifier = "(?:0|[1-9]\\d*|\\d*[A-Za-z-][0-9A-Za-z-]*)";
const number = "(?:0|[1-9]\\d*)";
const pattern = new RegExp(`^v(${number}\\.${number}\\.${number}(-${identifier}(?:\\.${identifier})*)?)$`);

/**
 * The one rule for what a release tag is: `v` and a semantic version, `undefined` for anything else. Build metadata
 * (`v1.2.3+build`) is refused: npm drops it from the version it serves.
 *
 * Read by check-release-tag.mjs (what publish.yml accepts), latest-release.mjs (the Storybook root, which refuses a
 * prerelease) and .storybook/version.ts, bundled for the browser: no Node import here.
 */
export function parseReleaseTag(tag: string): ReleaseTag | undefined {
  const match = pattern.exec(tag);
  return match?.[1] ? { version: match[1], prerelease: match[2] !== undefined } : undefined;
}
