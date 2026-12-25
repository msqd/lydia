import { parseReleaseTag } from "../scripts/release-tag";

/**
 * What a Storybook build documents, shown in the sidebar title and on the Documentation page.
 * Shared by the manager and the preview: no Node import here. The values come from `build-env.ts`
 * through the `env` of `main.ts`.
 */
export interface DocumentedBuild {
  version: string;
  commit: string;
  /** The tag or branch the build was made from. */
  ref: string;
}

const repository = "https://github.com/msqd/lydia";

export function isRelease(build: DocumentedBuild): boolean {
  return parseReleaseTag(build.ref)?.version === build.version;
}

export function shortCommit(build: DocumentedBuild): string {
  return build.commit.slice(0, 7);
}

const htmlEntities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Storybook renders the brand title as HTML: the ref and the commit come from the build and are escaped. */
export function sidebarTitle(build: DocumentedBuild): string {
  return `Lydia · ${build.ref} · ${shortCommit(build)}`.replace(
    /[&<>"']/g,
    (character) => htmlEntities[character] ?? character,
  );
}

export function sidebarUrl(build: DocumentedBuild): string {
  return isRelease(build) ? `${repository}/releases/tag/${build.ref}` : `${repository}/commit/${build.commit}`;
}

export function documentedBuild(env: Record<string, string | undefined>): DocumentedBuild | undefined {
  const version = env.STORYBOOK_LYDIA_VERSION;
  const commit = env.STORYBOOK_LYDIA_COMMIT;
  const ref = env.STORYBOOK_LYDIA_REF;
  return version && commit && ref ? { version, commit, ref } : undefined;
}
