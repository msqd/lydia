import { expect } from "vitest";

type Serializer = Parameters<typeof expect.addSnapshotSerializer>[0];

/**
 * React `useId` and Headless UI generate ids from a global counter, so adding a test above a snapshot test
 * rewrites every id in the file. Each distinct id of a snapshot is replaced by a placeholder numbered in order
 * of appearance, which keeps the relations between elements (`for`, `aria-controls`) readable.
 *
 * Only the values of the attributes that carry an id or refer to one are rewritten: text and other strings
 * (data ids, URLs, labels) are left alone.
 */
const ID_ATTRIBUTES = [
  "id",
  "for",
  "name",
  "aria-controls",
  "aria-labelledby",
  "aria-describedby",
  "aria-owns",
  "aria-activedescendant",
].join("|");

// Client ids (`_r_1f_`, `«r1f»`), server-rendered ids (`_R_0H1_`, `«R0H1»`), and the counter of a Headless UI id.
const GENERATED_ID =
  /(?<![A-Za-z0-9])(?:_[rR]_[A-Za-z0-9]+_|«[rR][A-Za-z0-9]+»)(?![A-Za-z0-9])|(?<=headlessui-[a-z-]+-)\d+(?![A-Za-z0-9])/g;

const ID_ATTRIBUTE_VALUE = new RegExp(`(?<![\\w-])((?:${ID_ATTRIBUTES})=")([^"]*)(")`, "g");

export function stabilizeIds(text: string): string {
  const placeholders = new Map<string, string>();
  const placeholderOf = (id: string): string => {
    let placeholder = placeholders.get(id);
    if (placeholder === undefined) {
      placeholder = `[id-${placeholders.size + 1}]`;
      placeholders.set(id, placeholder);
    }
    return placeholder;
  };
  return text.replace(
    ID_ATTRIBUTE_VALUE,
    (_match, open: string, value: string, close: string) => open + value.replace(GENERATED_ID, placeholderOf) + close,
  );
}

const hasGeneratedId = (text: string): boolean => stabilizeIds(text) !== text;

// Numbering is per snapshot value: while a node is printed, its descendants are left to the outermost call.
let stabilizing = false;

export const generatedIdNodeSerializer: Serializer = {
  test: (value: unknown) =>
    !stabilizing && typeof Element !== "undefined" && value instanceof Element && hasGeneratedId(value.outerHTML),
  serialize: (value, config, indentation, depth, refs, printer) => {
    stabilizing = true;
    try {
      return stabilizeIds(printer(value, config, indentation, depth, refs));
    } finally {
      stabilizing = false;
    }
  },
};

// A string snapshot (`toMatchInlineSnapshot` on `innerHTML`) is stabilized too.
export const generatedIdStringSerializer: Serializer = {
  test: (value: unknown) => !stabilizing && typeof value === "string" && hasGeneratedId(value),
  serialize: (value, config) => {
    const text = stabilizeIds(value as string);
    return `"${config.escapeString ? text.replace(/"|\\/g, "\\$&") : text}"`;
  },
};

expect.addSnapshotSerializer(generatedIdNodeSerializer);
expect.addSnapshotSerializer(generatedIdStringSerializer);
