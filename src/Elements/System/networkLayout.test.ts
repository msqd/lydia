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
});
