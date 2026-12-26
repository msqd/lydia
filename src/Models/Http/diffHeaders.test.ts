import { describe, expect, it } from "vitest";
import {
  NOT_HEADERS,
  NOT_LISTS,
  SHOWN_VALUES,
  throwingEntry,
  UNREADABLE_VALUES,
} from "../../Components/Formatter/headerValues.test-utils";
import { growthRatio, LINEAR_GROWTH_LIMIT } from "../../linearTime.test-utils";
import { diffHeaders } from "./diffHeaders";
import type { HttpHeader } from "./headers";

const h = (name: string, value: string) => ({ name, value });
const flat = (rows: ReturnType<typeof diffHeaders>) =>
  rows.map(({ status, name, value }) => `${status} ${name}=${value}`);

describe("diffHeaders", () => {
  it("marks identical lists unchanged", () => {
    expect(flat(diffHeaders([h("a", "1")], [h("a", "1")]))).toEqual(["unchanged a=1"]);
  });

  it("shows a changed value as an adjacent removed then added row", () => {
    expect(flat(diffHeaders([h("a", "2")], [h("a", "1")]))).toEqual(["removed a=1", "added a=2"]);
  });

  it("marks a header only in the baseline removed, at the end, names in order of first appearance and baseline order within a name", () => {
    const rows = diffHeaders([h("a", "1")], [h("z", "9"), h("a", "1"), h("y", "8")]);
    expect(flat(rows)).toEqual(["unchanged a=1", "removed z=9", "removed y=8"]);
  });

  it("marks a header only in the current list added", () => {
    expect(flat(diffHeaders([h("a", "1"), h("b", "2")], [h("a", "1")]))).toEqual(["unchanged a=1", "added b=2"]);
  });

  it("compares per occurrence: one of two identical headers removed gives exactly one removed row", () => {
    const rows = diffHeaders([h("accept", "x")], [h("accept", "x"), h("accept", "x")]);
    expect(flat(rows)).toEqual(["removed accept=x", "unchanged accept=x"]);
  });

  it("does not compare repeated names as a set: an added duplicate is shown", () => {
    const rows = diffHeaders([h("accept", "x"), h("accept", "x")], [h("accept", "x")]);
    expect(flat(rows)).toEqual(["unchanged accept=x", "added accept=x"]);
  });

  it("pairs equal values first, whatever their position", () => {
    const rows = diffHeaders([h("c", "b"), h("c", "new")], [h("c", "a"), h("c", "b")]);
    expect(flat(rows)).toEqual(["removed c=a", "unchanged c=b", "added c=new"]);
  });

  it("compares names ignoring case and shows each as spelled", () => {
    const rows = diffHeaders([h("Content-Type", "t")], [h("content-type", "t")]);
    expect(flat(rows)).toEqual(["unchanged Content-Type=t"]);
    expect(flat(diffHeaders([h("content-type", "t")], [h("Content-Type", "t")]))).toEqual(["unchanged content-type=t"]);
    expect(flat(diffHeaders([h("X-A", "2")], [h("x-a", "1")]))).toEqual(["removed x-a=1", "added X-A=2"]);
  });

  it("compares values case-sensitively", () => {
    expect(flat(diffHeaders([h("a", "V")], [h("a", "v")]))).toEqual(["removed a=v", "added a=V"]);
  });

  it("puts removed rows before the first current row of their name, not at the end", () => {
    const rows = diffHeaders([h("a", "1"), h("b", "2"), h("b", "3")], [h("b", "old"), h("a", "1")]);
    expect(flat(rows)).toEqual(["unchanged a=1", "removed b=old", "added b=2", "added b=3"]);
  });

  it("handles empty sides", () => {
    expect(diffHeaders([], [])).toEqual([]);
    expect(flat(diffHeaders([], [h("a", "1")]))).toEqual(["removed a=1"]);
    expect(flat(diffHeaders([h("a", "1")], []))).toEqual(["added a=1"]);
  });

  it("keeps the removed row before the first row of its name, not next to the changed one", () => {
    const rows = diffHeaders([h("a", "1"), h("a", "2")], [h("a", "1"), h("a", "old")]);
    expect(flat(rows)).toEqual(["removed a=old", "unchanged a=1", "added a=2"]);
  });

  it("does not fold non-ASCII letters: the Kelvin sign is not a k", () => {
    expect(flat(diffHeaders([h("x-\u212A", "1")], [h("x-k", "1")]))).toEqual(["added x-\u212A=1", "removed x-k=1"]);
  });

  it("does the work in linear time for many headers sharing one name", { timeout: 60_000 }, () => {
    const many = (size: number) => Array.from({ length: size }, (_, i) => h("x-foo", `v${i}`));
    const reversed = (size: number) => many(size).reverse();
    expect(growthRatio((size) => diffHeaders(many(size), reversed(size)), 2_000, 20_000)).toBeLessThan(
      LINEAR_GROWTH_LIMIT,
    );
    expect(diffHeaders(many(20_000), reversed(20_000))).toHaveLength(20_000);
  });
});

describe("diffHeaders with raw data", () => {
  const header = (value: unknown) => ({ name: "a", value }) as HttpHeader;
  const list = (value: unknown) => value as HttpHeader[];
  const unreadable = ["removed a=[unreadable baseline value]", "added a=[unreadable value]"];

  it.each(SHOWN_VALUES)("compares %s as its text", (_, value, shown) => {
    expect(flat(diffHeaders([header(value)], [header(shown)]))).toEqual([`unchanged a=${shown}`]);
  });

  it.each(UNREADABLE_VALUES)("never pairs %s, even with itself", (_, value) => {
    expect(flat(diffHeaders([header(value)], [header(value)]))).toEqual(unreadable);
  });

  it("never pairs a value whose getter throws", () => {
    expect(flat(diffHeaders([throwingEntry("a")], [throwingEntry("a")]))).toEqual(unreadable);
  });

  it.each(["[unreadable value]", "[unreadable baseline value]"])(
    "never reads the text %s as an unreadable value",
    (text) => {
      expect(flat(diffHeaders([header(text)], [header(Symbol())]))).toEqual([
        "removed a=[unreadable baseline value]",
        `added a=${text}`,
      ]);
      expect(flat(diffHeaders([header(Symbol())], [header(text)]))).toEqual([
        `removed a=${text}`,
        "added a=[unreadable value]",
      ]);
    },
  );

  it("skips what is no header, on both sides", () => {
    const headers = list([...NOT_HEADERS, header("1")]);
    expect(flat(diffHeaders(headers, headers))).toEqual(["unchanged a=1"]);
  });

  it.each(NOT_LISTS)("reads headers %j as no headers", (value) => {
    expect(diffHeaders(list(value), [header("1")])).toEqual([]);
  });

  it.each(NOT_LISTS)("reads baseline %j as no baseline", (value) => {
    expect(flat(diffHeaders([header("1")], list(value)))).toEqual(["unchanged a=1"]);
  });
});
