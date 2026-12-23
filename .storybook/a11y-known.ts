/**
 * The axe violations lydia's stories had when axe first ran over them, by
 * story and by rule. All burned down: every rule gates every story.
 *
 * A violation that cannot be fixed at once goes here, by story title, story
 * name and rule, never as a rule switched off in `preview.ts`. The story run
 * fails on an entry whose rule no longer fires (`a11y-check.ts`), and
 * `a11y-known.test.tsx` on one naming a story that does not exist.
 */
export const knownViolations: Record<string, Record<string, string[]>> = {};

/**
 * The entry of `a11y-known.fixture.stories.tsx`, which keeps the check in the
 * story run while the list above is empty.
 */
export const fixtureViolations: typeof knownViolations = {
  "Testing/Known accessibility violation": { "Unnamed Button": ["button-name"] },
};
