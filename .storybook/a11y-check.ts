import type { Preview } from "@storybook/react-vite";
import { fixtureViolations, knownViolations } from "./a11y-known";

type Context = Parameters<Extract<Preview["afterEach"], (...args: never[]) => unknown>>[0];

/** What is read of an axe violation; `axe-core` comes with the addon and is no dependency of ours. */
type Violation = { id: string; help: string; nodes: { target: unknown[] }[] };

const knownRules = ({ title, name }: Context): string[] | undefined =>
  knownViolations[title]?.[name] ?? fixtureViolations[title]?.[name];

const isTurnedOff = ({ parameters }: Context): boolean =>
  parameters.a11y?.disable === true || parameters.a11y?.test === "off";

/**
 * Holds each story listed in `a11y-known.ts` to exactly its listed violations.
 *
 * It goes before the a11y addon in `setProjectAnnotations`: `afterEach` hooks
 * run last first, so this one reads the report the addon has just written. When
 * a play function fails, neither runs and the story fails on its own error.
 */
export const a11yCheck = {
  // The listed story still runs every rule, and the addon only warns about it:
  // the verdict is the comparison below.
  beforeEach: (context: Context) => {
    if (knownRules(context) && !isTurnedOff(context)) {
      context.parameters.a11y = { ...context.parameters.a11y, test: "todo" };
    }
  },

  afterEach: (context: Context) => {
    const known = knownRules(context);
    // `manual`: whoever runs the tests has switched accessibility checks off.
    if (!known || context.globals.a11y?.manual) return;

    const story = `"${context.title} > ${context.name}"`;
    if (isTurnedOff(context)) {
      throw new Error(`${story} is listed in .storybook/a11y-known.ts and axe is turned off on it.`);
    }

    const result = context.reporting.reports.find((report) => report.type === "a11y")?.result as
      | { violations?: Violation[] }
      | undefined;
    if (!result) {
      throw new Error(`${story} is listed in .storybook/a11y-known.ts and there is no axe report to compare.`);
    }
    // axe itself failed: the addon's report carries the error and fails the story.
    if (!result.violations) return;

    const fired = new Set(result.violations.map(({ id }) => id));
    const problems = [
      ...known
        .filter((rule) => !fired.has(rule))
        .map((rule) => `no longer fires, remove it from .storybook/a11y-known.ts: ${rule}`),
      ...result.violations
        .filter(({ id }) => !known.includes(id))
        .map(
          ({ id, help, nodes }) =>
            `fires and is not listed: ${id} (${help}) at ${nodes.map(({ target }) => target.join(" ")).join(", ")}`,
        ),
    ];
    if (problems.length > 0) {
      throw new Error(`Known accessibility exceptions of ${story}:\n${problems.join("\n")}`);
    }
  },
};
