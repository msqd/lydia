import { expect } from "vitest";

type Serializer = Parameters<typeof expect.addSnapshotSerializer>[0];

/**
 * React `useId` and Headless UI generate ids from a global counter, so adding a test above a snapshot test
 * rewrites every id in the file. Each distinct id of a snapshot value is replaced by a placeholder numbered in
 * order of appearance across the value (elements, fragments, plain arrays and objects, HTML strings), which
 * keeps the relations between elements (`for`, `aria-controls`) readable.
 *
 * Only the values of the attributes that carry an id or refer to one are rewritten: on the nodes of a DOM
 * value, inside the tags of an HTML string. Text and other strings (data ids, URLs, labels) are left alone.
 * A value with no id to replace is printed as is: the copy loses what a plain copy cannot keep (cycles through
 * other objects, `arguments`, array subclasses, holes, non-enumerable properties).
 */
const ID_ATTRIBUTES = [
  "id",
  "for",
  "name",
  "form",
  "list",
  "popovertarget",
  "aria-controls",
  "aria-labelledby",
  "aria-describedby",
  "aria-owns",
  "aria-activedescendant",
  "aria-errormessage",
  "aria-details",
];

// Client ids (`_r_1f_`, `«r1f»`), server-rendered ids (`_R_0H1_`, `«R0H1»`), and the counter of a Headless UI id.
const GENERATED_ID =
  /(?<![A-Za-z0-9])(?:_[rR]_[A-Za-z0-9]+_|«[rR][A-Za-z0-9]+»)(?![A-Za-z0-9])|(?<=headlessui-[a-z-]+-)\d+(?![A-Za-z0-9])/g;

// A start tag of an HTML string, quoted attribute values included, and an id attribute inside it.
const START_TAG = /<[A-Za-z][^\s/>]*(?:[^>"']|"[^"]*"|'[^']*')*>/g;
const ID_ATTRIBUTE_VALUE = new RegExp(`(?<=\\s)((?:${ID_ATTRIBUTES.join("|")})=")([^"]*)(")`, "g");

type Numbering = (id: string) => string;

function numberingInto(placeholders: Map<string, string>): Numbering {
  return (id) => {
    let placeholder = placeholders.get(id);
    if (placeholder === undefined) {
      placeholder = `[id-${placeholders.size + 1}]`;
      placeholders.set(id, placeholder);
    }
    return placeholder;
  };
}

function stabilizeHtml(html: string, numbering: Numbering): string {
  return html.replace(START_TAG, (tag) =>
    tag.replace(
      ID_ATTRIBUTE_VALUE,
      (_match, open: string, value: string, close: string) => open + value.replace(GENERATED_ID, numbering) + close,
    ),
  );
}

// Elements in document order, attributes in name order: the order the snapshot prints them in.
function stabilizeNode(node: Node, numbering: Numbering): Node {
  const copy = node.cloneNode(true);
  const elements = copy instanceof Element ? [copy] : [];
  if (copy instanceof Element || copy instanceof DocumentFragment) {
    elements.push(...copy.querySelectorAll("*"));
  }
  for (const element of elements) {
    for (const name of element.getAttributeNames().sort()) {
      if (ID_ATTRIBUTES.includes(name)) {
        const value = element.getAttribute(name) ?? "";
        element.setAttribute(name, value.replace(GENERATED_ID, numbering));
      }
    }
  }
  return copy;
}

const isNode = (value: unknown): value is Node => typeof Node !== "undefined" && value instanceof Node;

function isPlainObject(value: unknown): value is Record<PropertyKey, unknown> {
  if (typeof value !== "object" || value === null || "$$typeof" in value) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

const isStabilized = (value: unknown): boolean =>
  typeof value === "string" || isNode(value) || Array.isArray(value) || isPlainObject(value);

// A copy of the value with its ids replaced. Object keys are visited in name order, as the snapshot prints them.
function stabilize(value: unknown, numbering: Numbering, copies: Map<object, unknown>): unknown {
  if (typeof value === "string") {
    return stabilizeHtml(value, numbering);
  }
  if (isNode(value)) {
    return stabilizeNode(value, numbering);
  }
  if (!Array.isArray(value) && !isPlainObject(value)) {
    return value;
  }
  const existing = copies.get(value);
  if (existing !== undefined) {
    return existing;
  }
  if (Array.isArray(value)) {
    const copy: unknown[] = [];
    copies.set(value, copy);
    for (const item of value) {
      copy.push(stabilize(item, numbering, copies));
    }
    return copy;
  }
  const copy: Record<PropertyKey, unknown> = Object.create(Object.getPrototypeOf(value));
  copies.set(value, copy);
  for (const key of Object.keys(value).sort()) {
    copy[key] = stabilize(value[key], numbering, copies);
  }
  for (const symbol of Object.getOwnPropertySymbols(value)) {
    if (Object.getOwnPropertyDescriptor(value, symbol)?.enumerable) {
      copy[symbol] = value[symbol];
    }
  }
  return copy;
}

/**
 * A copy of the value with each distinct generated id replaced by `[id-N]`, numbered once for the whole value;
 * the value itself when no id is replaced.
 */
export function stabilizeIds<T>(value: T): T {
  const placeholders = new Map<string, string>();
  const copy = stabilize(value, numberingInto(placeholders), new Map());
  return placeholders.size === 0 ? value : (copy as T);
}

// The serializer takes the top-level snapshot value; the copy it prints is left to the other serializers.
let stabilizing = false;

export const generatedIdSerializer: Serializer = {
  test: (value: unknown) => !stabilizing && isStabilized(value),
  serialize: (value, config, indentation, depth, refs, printer) => {
    stabilizing = true;
    try {
      return printer(stabilizeIds(value), config, indentation, depth, refs);
    } finally {
      stabilizing = false;
    }
  },
};

expect.addSnapshotSerializer(generatedIdSerializer);
