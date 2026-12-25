import { storyNameFromExport } from "storybook/internal/csf";
import { describe, expect, it } from "vitest";
import { a11yCheck } from "../.storybook/a11y-check";
import { fixtureViolations, knownViolations } from "../.storybook/a11y-known";

type Tagged = { tags?: string[]; name?: string; storyName?: string };
type StoryModule = Record<string, unknown> & { default?: Tagged & { title?: string } };

const listed = Object.entries(knownViolations).flatMap(([title, byName]) =>
  Object.keys(byName).map((name) => `${title} > ${name}`),
);

/**
 * Every story the known-violations list names exists and is run. An entry left
 * behind when a story is renamed or deleted would silently cover whatever story
 * takes that name next, and a story left out of the run is never checked.
 */
describe("the known axe violations", () => {
  const modules = import.meta.glob<StoryModule>("./**/*.stories.tsx", { eager: true });
  const stories = new Map<string, string[]>();

  for (const module of Object.values(modules)) {
    const title = module.default?.title;
    if (!title) continue;
    for (const [exported, value] of Object.entries(module)) {
      if (exported === "default" || (typeof value !== "object" && typeof value !== "function") || value === null)
        continue;
      const story = value as Tagged;
      const name =
        story.storyName ?? (typeof value === "object" ? story.name : undefined) ?? storyNameFromExport(exported);
      stories.set(`${title} > ${name}`, [...(module.default?.tags ?? []), ...(story.tags ?? [])]);
    }
  }

  it("name only stories that exist", () => {
    expect(listed.filter((story) => !stories.has(story))).toEqual([]);
  });

  it("name only stories that the story run includes", () => {
    expect(listed.filter((story) => stories.get(story)?.includes("!test"))).toEqual([]);
  });
});

/**
 * The comparison of the axe report with the list, for the story the fixture
 * entry names: the list itself can be empty.
 */
describe("the check of the known axe violations", () => {
  const [title, byName] = Object.entries(fixtureViolations)[0]!;
  const [name, rules] = Object.entries(byName)[0]!;
  const rule = rules[0]!;
  const story = `${title} > ${name}`;

  type Context = Parameters<typeof a11yCheck.afterEach>[0];

  const violation = (id: string) => ({ id, help: `help of ${id}`, nodes: [{ target: [`.${id}`] }] });

  function context({
    of = { title, name },
    a11y = {},
    manual = false,
    violations,
    error,
  }: {
    of?: { title: string; name: string };
    a11y?: Record<string, unknown>;
    manual?: boolean;
    violations?: string[];
    error?: Error;
  } = {}) {
    const result = error ? { error } : violations && { violations: violations.map(violation) };
    return {
      ...of,
      parameters: { a11y },
      globals: { a11y: { manual } },
      reporting: { reports: result ? [{ type: "a11y", result }] : [] },
    } as unknown as Context;
  }

  const check = (options?: Parameters<typeof context>[0]) => () => a11yCheck.afterEach(context(options));

  it("turns a listed story's violations into warnings, without switching a rule off", () => {
    const listedStory = context({ a11y: { test: "error" } });

    a11yCheck.beforeEach(listedStory);

    expect(listedStory.parameters.a11y).toEqual({ test: "todo" });
  });

  it("leaves an unlisted story alone", () => {
    const other = context({ of: { title, name: "Unlisted" }, a11y: { test: "error" }, violations: [rule] });

    a11yCheck.beforeEach(other);

    expect(other.parameters.a11y).toEqual({ test: "error" });
    expect(() => a11yCheck.afterEach(other)).not.toThrow();
  });

  it("passes when the listed rules are the ones that fire", () => {
    expect(check({ violations: [rule] })).not.toThrow();
  });

  it("fails on a listed rule that no longer fires, naming the story and the rule", () => {
    expect(check({ violations: [] })).toThrow(`"${story}"`);
    expect(check({ violations: [] })).toThrow(`no longer fires, remove it from .storybook/a11y-known.ts: ${rule}`);
  });

  it("fails on a rule that fires and is not listed", () => {
    expect(check({ violations: [rule, "image-alt"] })).toThrow(
      "fires and is not listed: image-alt (help of image-alt) at .image-alt",
    );
  });

  it.each([{ test: "off" }, { disable: true }])("fails when the story turns axe off with %o", (a11y) => {
    const off = context({ a11y });

    a11yCheck.beforeEach(off);

    expect(off.parameters.a11y).toEqual(a11y);
    expect(() => a11yCheck.afterEach(off)).toThrow("axe is turned off");
    expect(() => a11yCheck.afterEach(off)).not.toThrow("no longer fires");
  });

  it("fails when axe left no report, without calling the entry stale", () => {
    expect(check()).toThrow("no axe report");
    expect(check()).not.toThrow("no longer fires");
  });

  it("says nothing when the person running the tests turned accessibility checks off", () => {
    expect(check({ manual: true })).not.toThrow();
  });

  it("leaves a failed axe run to the report that carries its error", () => {
    expect(check({ error: new Error("axe broke") })).not.toThrow();
  });
});
