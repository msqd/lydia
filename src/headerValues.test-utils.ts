const circular = () => {
  const value: Record<string, unknown> = {};
  value.self = value;
  return value;
};

const nested = (depth: number) => {
  let value: unknown[] = [];
  for (let i = 0; i < depth; i++) value = [value];
  return value;
};

/** A header value that is not text, and the text it shows as. */
export const SHOWN_VALUES: [string, unknown, string][] = [
  ["a number", 42, "42"],
  ["NaN", Number.NaN, "NaN"],
  ["a bigint", 1n, "1"],
  ["a boolean", false, "false"],
  ["null", null, "null"],
  ["undefined", undefined, "undefined"],
  ["an object", { a: { b: 1 } }, '{"a":{"b":1}}'],
  ["an array", ["a", "b"], '["a","b"]'],
];

/** A header value with no faithful text. */
export const UNREADABLE_VALUES: [string, unknown][] = [
  ["a circular object", circular()],
  ["a value nested 100,000 deep", nested(100_000)],
  ["a function", () => 1],
  ["a symbol", Symbol("a")],
  ["a Map", new Map([["a", 1]])],
  [
    "a throwing toJSON",
    {
      toJSON() {
        throw new Error("toJSON");
      },
    },
  ],
];

/** An entry whose `value` cannot even be read. */
export const throwingEntry = (name: string) => ({
  name,
  get value(): string {
    throw new Error("value");
  },
});

/** Entries that are no header: not an object, or with a name that is not text. */
export const NOT_HEADERS: unknown[] = [
  null,
  undefined,
  "Accept",
  42,
  Object.assign(() => 1, { value: "x" }),
  {},
  { name: null, value: "x" },
  { name: 42, value: "x" },
];

/** What `headers` or `baseline` may hold in place of a list. */
export const NOT_LISTS: unknown[] = [undefined, null, {}, "Accept: */*", 42, true];
