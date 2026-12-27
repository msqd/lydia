/**
 * What raw data may hold in an optional field of a transaction, or of a message, in place of its value: every row reads
 * as absent. Add a row here and every view, facet, filter and search tested for it gets it.
 */

/** Objects, which a page cannot draw and `String` may refuse to write. */
export const OBJECTS: [string, unknown][] = [
  ["an empty object", {}],
  ["an object", { a: 1 }],
  ["an object with no text", { toString: null }],
  ["a list of objects", [{}]],
];

const NO_VALUE: [string, unknown][] = [
  ["absent", undefined],
  ["null", null],
  ["an empty string", ""],
  ["a blank string", "  "],
  ["a string of Unicode spaces", "\u00a0\u3000"],
  ["a string of control characters", "\u0001"],
  ["a boolean", true],
  ...OBJECTS,
];

/** Not a text. */
export const NOT_TEXTS: [string, unknown][] = [...NO_VALUE, ["a number", 42]];

/** Not a number. */
export const NOT_NUMBERS: [string, unknown][] = [
  ...NO_VALUE,
  ["a number written as text", "200"],
  ["NaN", Number.NaN],
  ["Infinity", Number.POSITIVE_INFINITY],
];
