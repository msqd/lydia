import { describe, expect, it } from "vitest";
import { stackApart, stackBoxes } from "./networkLayout";

const nodes = (...tops: number[]) => stackApart(tops, 70, 95);

/**
 * Runs `work`, failing once it has taken more than `budget` items from array iterators: a count that is the same on
 * any machine. Only what goes through the array iterator (spread, `for...of`, destructuring) is counted: copying a
 * group at each merge that way overruns the budget, copying it with `slice` or `concat` does not.
 */
function withIterationBudget<Result>(budget: number, work: () => Result): Result {
  const arrayIterator: Iterator<unknown> = Object.getPrototypeOf([][Symbol.iterator]());
  const next = arrayIterator.next;
  let taken = 0;
  arrayIterator.next = function (this: Iterator<unknown>) {
    taken += 1;
    if (taken > budget) throw new Error(`more than ${budget} items iterated`);
    return next.call(this);
  };
  try {
    return work();
  } finally {
    arrayIterator.next = next;
  }
}

describe("stackApart", () => {
  it("leaves boxes that do not overlap where they are, touching ones included", () => {
    expect(nodes(335, 50, 120.1)).toEqual([335, 50, 120.1]);
  });

  it("stacks colliding boxes around their average, keeping the order of equal ones", () => {
    expect(nodes(145, 145, 145)).toEqual([50, 145, 240]);
  });

  it("orders a group by where its boxes were", () => {
    expect(nodes(220, 200)).toEqual([257.5, 162.5]);
  });

  it("merges groups that collide once stacked", () => {
    // The pair at 300 stacks up to 252.5, onto the box at 195.
    expect(nodes(195, 300, 300)).toEqual([170, 265, 360]);
  });

  it("never goes above the first row", () => {
    expect(nodes(50, 50, 50)).toEqual([50, 145, 240]);
  });

  it("leaves a box that collides with nothing above the first row", () => {
    expect(nodes(-2, 200)).toEqual([-2, 200]);
  });

  it("stacks a group that sits above the first row from its highest box, clear of the next one", () => {
    expect(stackApart([10, 10, 60], 24, 24)).toEqual([10, 34, 60]);
  });

  it("merges a group stacked above the first row with the box it then covers", () => {
    expect(stackApart([10, 10, 40], 24, 24)).toEqual([10, 34, 58]);
  });

  it("takes an empty column", () => {
    expect(nodes()).toEqual([]);
  });

  it("leaves a box alone in its column, above the first row included", () => {
    expect([nodes(145), nodes(-30.5)]).toEqual([[145], [-30.5]]);
  });

  it("carries a merge up through every group it then covers", () => {
    // The boxes above touch without overlapping until the pair at 180 pushes each into the previous one.
    const tops = stackApart([100, 124, 148, 180, 180], 24, 24);
    expect(tops.map((top) => top.toFixed(1))).toEqual(["98.4", "122.4", "146.4", "170.4", "194.4"]);
  });

  it("averages negative and fractional tops", () => {
    expect(stackApart([-10.5, -10.25, 100.75, 101], 24, 24)).toEqual([-10.5, 13.5, 88.875, 112.875]);
  });

  it("takes a height or a step of 0", () => {
    expect(stackApart([100, 100, 90], 0, 24)).toEqual([100, 100, 90]);
    expect(stackApart([100, 110, 90], 24, 0)).toEqual([100, 100, 100]);
    expect(stackApart([100, 100], 0, 0)).toEqual([100, 100]);
  });

  it("leaves a NaN top as it is, without moving the others onto it", () => {
    expect(stackApart([100, Number.NaN, 100], 24, 24)).toEqual([100, Number.NaN, 100]);
    expect(stackApart([Number.NaN, 200, 190, 60], 24, 24)).toEqual([Number.NaN, 207, 183, 60]);
  });

  it("merges 50,000 boxes in work proportional to their number", () => {
    const count = 50_000;
    const tops = new Array<number>(count).fill(145);

    const result = withIterationBudget(10 * count, () => stackApart(tops, 24, 24));

    expect([result.length, result[0], result[1], result[count - 1]]).toEqual([count, 50, 74, 50 + 24 * (count - 1)]);
  });

  it("places the other boxes of a sparse column as if the hole were not there", () => {
    // biome-ignore lint/suspicious/noSparseArray: a sparse `topology` column gives sparse tops
    const [first, , last] = stackApart([145, , 145] as number[], 70, 95);

    expect([first, last]).toEqual([97.5, 192.5]);
  });
});

describe("stackBoxes", () => {
  it("writes the new top of each box, in place and in their order", () => {
    const boxes = [
      { id: "a", y: 220 },
      { id: "b", y: 200 },
    ];

    stackBoxes(boxes, 70, 95);

    expect(boxes).toEqual([
      { id: "a", y: 257.5 },
      { id: "b", y: 162.5 },
    ]);
  });
});
