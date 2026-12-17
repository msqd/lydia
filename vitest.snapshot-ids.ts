import { expect } from "vitest";

type Serializer = Parameters<typeof expect.addSnapshotSerializer>[0];

/**
 * React `useId` and Headless UI generate ids from a global counter, so adding a test above a snapshot test
 * rewrites every id in the file. Each distinct id of a snapshot is replaced by a placeholder numbered in order
 * of appearance, which keeps the relations between elements (`for`, `aria-controls`) readable.
 */
const GENERATED_ID_SOURCE = String.raw`_r_[a-z0-9]+_|«r[a-z0-9]+»|(?<=headlessui-[a-z-]+-)\d+`;

export function stabilizeIds(text: string): string {
  const placeholders = new Map<string, string>();
  return text.replace(new RegExp(GENERATED_ID_SOURCE, "g"), (id) => {
    let placeholder = placeholders.get(id);
    if (placeholder === undefined) {
      placeholder = `[id-${placeholders.size + 1}]`;
      placeholders.set(id, placeholder);
    }
    return placeholder;
  });
}

const hasGeneratedId = (text: string): boolean => new RegExp(GENERATED_ID_SOURCE).test(text);

const markupOf = (node: Node): string => (node instanceof Element ? node.outerHTML : (node.textContent ?? ""));

const printing = new WeakSet<object>();

export const generatedIdNodeSerializer: Serializer = {
  test: (value: unknown) =>
    typeof Node !== "undefined" && value instanceof Node && !printing.has(value) && hasGeneratedId(markupOf(value)),
  serialize: (value, config, indentation, depth, refs, printer) => {
    printing.add(value as Node);
    try {
      return stabilizeIds(printer(value, config, indentation, depth, refs));
    } finally {
      printing.delete(value as Node);
    }
  },
};

// A string snapshot (`toMatchInlineSnapshot` on `innerHTML`) is stabilized too.
export const generatedIdStringSerializer: Serializer = {
  test: (value: unknown) => typeof value === "string" && hasGeneratedId(value),
  serialize: (value, config) => {
    const text = stabilizeIds(value as string);
    return `"${config.escapeString ? text.replace(/"|\\/g, "\\$&") : text}"`;
  },
};

expect.addSnapshotSerializer(generatedIdNodeSerializer);
expect.addSnapshotSerializer(generatedIdStringSerializer);
