import { expect } from "vitest";

type Serializer = Parameters<typeof expect.addSnapshotSerializer>[0];

/**
 * React `useId` and Headless UI generate ids from a global counter, so adding a test above a snapshot test
 * rewrites every id in the file. When the snapshot value is a DOM element or fragment, each distinct id of the
 * tree is replaced by a placeholder numbered in order of appearance, which keeps the relations between
 * elements (`for`, `aria-controls`) readable.
 *
 * Only the values of the attributes that carry an id or refer to one are rewritten, on a copy of the tree: text
 * and other attributes are left alone. Every other value is printed as without the serializer, and so is a tree
 * the copy would misprint (see `isClonable`).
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

type Tree = Element | DocumentFragment;

const ELEMENT_NODE = 1;
const DOCUMENT_FRAGMENT_NODE = 11;

// By `nodeType`, not `instanceof`, so that a tree from another realm (an iframe's document) is recognised too.
const isTree = (value: unknown): value is Tree =>
  typeof value === "object" &&
  value !== null &&
  "nodeType" in value &&
  (value.nodeType === ELEMENT_NODE || value.nodeType === DOCUMENT_FRAGMENT_NODE) &&
  "querySelectorAll" in value;

const elementsOf = (tree: Tree): Element[] =>
  tree.nodeType === ELEMENT_NODE ? [tree as Element, ...tree.querySelectorAll("*")] : [...tree.querySelectorAll("*")];

// An autonomous custom element (`<x-foo>`) or a customized built-in (`<button is="x-foo">`) whose name is defined.
const isDefinedCustomElement = (element: Element) => {
  const registry = element.ownerDocument.defaultView?.customElements;
  const is = element.getAttribute("is");
  return (
    registry !== undefined &&
    (registry.get(element.localName) !== undefined || (is !== null && registry.get(is) !== undefined))
  );
};

// The copy would lose a shadow root (its subtree would vanish from the snapshot), a `ShadowRoot` cannot be cloned,
// and cloning a defined custom element runs its constructor: such a tree is printed as without the serializer.
// A `ShadowRoot` is the fragment with a `host`; an `<a>` or `<area>` element has one too (its URL's).
const isClonable = (tree: Tree) =>
  !(tree.nodeType === DOCUMENT_FRAGMENT_NODE && "host" in tree) &&
  elementsOf(tree).every((element) => element.shadowRoot === null && !isDefinedCustomElement(element));

// A copy of the tree, its ids numbered once. Elements in document order, attributes in name order: the order
// the snapshot prints them in.
export function stabilizeIds(tree: Tree): Tree {
  const placeholders = new Map<string, string>();
  const numbering = (id: string) => {
    let placeholder = placeholders.get(id);
    if (placeholder === undefined) {
      placeholder = `[id-${placeholders.size + 1}]`;
      placeholders.set(id, placeholder);
    }
    return placeholder;
  };
  const copy = tree.cloneNode(true) as Tree;
  for (const element of elementsOf(copy)) {
    for (const name of element.getAttributeNames().sort()) {
      if (ID_ATTRIBUTES.includes(name)) {
        element.setAttribute(name, (element.getAttribute(name) ?? "").replace(GENERATED_ID, numbering));
      }
    }
  }
  return copy;
}

// Only the top-level snapshot value is stabilised; the copy, and a tree nested in another value, are printed by
// the other serializers.
let printing = false;

export const generatedIdSerializer: Serializer = {
  test: (value: unknown) => !printing && isTree(value) && isClonable(value),
  serialize: (value, config, indentation, depth, refs, printer) => {
    printing = true;
    try {
      return printer(depth === 0 ? stabilizeIds(value) : value, config, indentation, depth, refs);
    } finally {
      printing = false;
    }
  },
};

expect.addSnapshotSerializer(generatedIdSerializer);
