import type { NetworkEdgesProps } from "./NetworkEdges";

// The picker's box: boxes that touch leave a gap, the picker itself being 20 px tall. A picker that names "Half-Open",
// the longest name, is wider: it runs past the box on the right, into the room left between the columns.
export const pickerWidth = 100;
export const pickerHeight = 24;
// The nodes' first row: a stack goes no higher, to stay out of the headers.
export const layoutTop = 50;

/**
 * Moves apart the boxes of one column that overlap. Those that collide are stacked `step` apart around the average of
 * where they were, and groups that then collide are merged; the others do not move, wherever they are. A stack goes no
 * higher than `layoutTop` or, if one of its boxes was already above it, than the highest of them.
 *
 * @param tops where each box wants to be; equal values keep their order.
 * @returns the new tops, in the order of `tops`.
 */
export function stackApart(tops: number[], height: number, step: number): number[] {
  // `flatMap` skips the holes of a sparse array.
  const order = tops.flatMap((top, index) => ({ top, index })).sort((a, b) => a.top - b.top);
  // A group is the boxes `order[start]` to `order[end - 1]`, from the highest, whose top is `first`.
  type Group = { start: number; end: number; sum: number; first: number };
  // A box alone is its own floor, so it stays.
  const topOf = ({ start, end, sum, first }: Group) =>
    Math.max(Math.min(layoutTop, first), sum / (end - start) - (step * (end - start - 1)) / 2);
  const bottomOf = (group: Group) => topOf(group) + step * (group.end - group.start - 1) + height;

  const groups: Group[] = [];
  for (const [position, { top }] of order.entries()) {
    let group: Group = { start: position, end: position + 1, sum: top, first: top };
    let above = groups.at(-1);
    while (above && topOf(group) < bottomOf(above)) {
      group = { start: above.start, end: group.end, sum: above.sum + group.sum, first: above.first };
      groups.pop();
      above = groups.at(-1);
    }
    groups.push(group);
  }

  const result = [...tops];
  for (const group of groups) {
    for (const [offset, { index }] of order.slice(group.start, group.end).entries()) {
      result[index] = topOf(group) + step * offset;
    }
  }
  return result;
}

/** Moves apart the boxes of one column, as `stackApart` does their tops, and writes each `y`. */
export function stackBoxes(boxes: Array<{ y: number }>, height: number, step: number): void {
  const tops = stackApart(
    boxes.map((box) => box.y),
    height,
    step,
  );
  for (const [i, top] of tops.entries()) {
    const box = boxes[i];
    if (box) box.y = top;
  }
}

/**
 * The top left corner of each connection's picker, in the order of `connections`: at the middle of its edge, unless
 * it would overlap another of its column. `undefined` for a connection without a circuit breaker or missing a node.
 */
export function placePickers(
  connections: NetworkEdgesProps["connections"],
  positions: NetworkEdgesProps["positions"],
): Array<{ x: number; y: number } | undefined> {
  const nodes = new Map(
    [...positions.entrypoints, ...positions.proxies, ...positions.endpoints].map((node) => [node.id, node]),
  );
  const places = connections.map((connection) => {
    const from = nodes.get(connection.from);
    const to = nodes.get(connection.to);
    if (!connection.circuitBreaker || !from || !to) return undefined;
    return {
      x: (from.x + from.width + to.x) / 2 - pickerWidth / 2,
      y: (from.y + from.height / 2 + to.y + to.height / 2) / 2 - pickerHeight / 2,
    };
  });

  const columns = new Set(places.flatMap((place) => place?.x ?? []));
  for (const x of columns) {
    const column = places.filter((place) => place?.x === x) as Array<{ x: number; y: number }>;
    stackBoxes(column, pickerHeight, pickerHeight);
  }
  return places;
}
