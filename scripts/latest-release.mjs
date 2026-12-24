import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseReleaseTag } from "./release-tag.ts";

// Prints the tag the Storybook root documents: the highest release on origin/main, in the repository at the current
// directory, whose version npm serves. Exits 1 if there is none, or if the registry could not tell.
//
// `node latest-release.mjs [<tag>]`: the release that deploys, if one does. The root is then never lower: npm served
// that version a moment ago, so a "not found" is a replica that lags. A prerelease sets no such floor.
const { name } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const isPublished = fileURLToPath(new URL("is-published.mjs", import.meta.url));

const own = process.argv[2];
const floor = own && !parseReleaseTag(own)?.prerelease ? own : undefined;
// The full ref: git reads the short `origin/main` as a tag of that name first
const onMain = ["--merged", "refs/remotes/origin/main"];
let tags = execFileSync("git", ["tag", "--list", "v*", ...onMain, "--sort=-version:refname"], {
  encoding: "utf8",
}).split("\n");
if (floor) tags = tags.slice(0, tags.indexOf(floor) + 1);

for (const tag of tags) {
  const release = parseReleaseTag(tag);
  if (!release || release.prerelease) continue;

  const { status } = spawnSync(process.execPath, [isPublished, name, release.version], { stdio: "inherit" });
  if (status === 0) {
    console.log(tag);
    process.exit(0);
  }
  if (status !== 1) {
    console.error(`::error::Could not tell whether npm serves ${name}@${release.version}`);
    process.exit(1);
  }
  console.error(`::warning::${tag} is not on npm, skipped`);
}

console.error(
  `::error::No release tag v<major>.<minor>.<patch> on main${floor ? `, from ${floor} up,` : ""} whose version npm serves`,
);
process.exit(1);
