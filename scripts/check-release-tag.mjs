import { readFileSync } from "node:fs";
import { parseReleaseTag } from "./release-tag.ts";

const tag = process.argv[2] ?? "";
const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const release = parseReleaseTag(tag);

if (!release) {
  console.error(`Tag "${tag}" is not a release tag (expected "v" and a semantic version, without build metadata).`);
  process.exit(1);
}
if (release.version !== version) {
  console.error(`Tag "${tag}" does not match package.json version "${version}" (expected "v${version}").`);
  process.exit(1);
}
console.log(`Tag ${tag} matches package.json version.`);
