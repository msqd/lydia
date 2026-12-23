import { describe, expect, it } from "vitest";
import { stackApart } from "./networkLayout";

const nodes = (...tops: number[]) => stackApart(tops, 70, 95);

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

  it("takes an empty column", () => {
    expect(nodes()).toEqual([]);
  });
});
