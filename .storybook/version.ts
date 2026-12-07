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
  return build.ref === `v${build.version}`;
}

export function shortCommit(build: DocumentedBuild): string {
  return build.commit.slice(0, 7);
}

export function sidebarTitle(build: DocumentedBuild): string {
  return `Lydia · ${build.ref} · ${shortCommit(build)}`;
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
