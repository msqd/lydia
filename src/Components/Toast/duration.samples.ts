// What consumer data can hold where a duration is expected, whatever the prop type says
export const invalidDurations: [string, unknown][] = [
  ["undefined", undefined],
  ["null", null],
  ["NaN", Number.NaN],
  ["-1", -1],
  ["Infinity", Number.POSITIVE_INFINITY],
  ['"abc"', "abc"],
  ['"3000"', "3000"],
  ["2147483648", 2147483648],
];
