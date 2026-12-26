import { headerKey } from "./headerKey";
import type { HttpHeader } from "./headers";
import { type ReadHeader, readHeaders, UNREADABLE_VALUE } from "./readHeaders";

export type HeaderDiffStatus = "unchanged" | "removed" | "added";

export interface HeaderDiffRow extends HttpHeader {
  status: HeaderDiffStatus;
}

/** The baseline occurrences of one name, with the positions of each value still to pair. */
interface BaselineGroup {
  occurrences: ReadHeader[];
  unpaired: Map<string, { positions: number[]; next: number }>;
  paired: Set<number>;
}

/**
 * Compares `headers` to `baseline`, name by name (ASCII case-insensitive, names kept as spelled).
 * Within a name, equal values pair first; the leftovers are removed (baseline only) or added
 * (current only). Rows follow the current order; a name's removed rows sit just before its first
 * current row, or at the end when the name is gone.
 *
 * That placement is the rule for every name. For a changed value it gives "removed then added,
 * adjacent" only when the changed row is the first of its name: with repeated names, the removed row
 * still goes before the name's first current row, not next to the row that replaced it. Runs in
 * linear time.
 *
 * Raw data may carry anything: both sides are read by `readHeaders`, and an unreadable value never pairs. `headers`
 * that is not an array gives no row, a `baseline` that is not one marks nothing.
 */
export function diffHeaders(headers: HttpHeader[], baseline: HttpHeader[]): HeaderDiffRow[] {
  if (!Array.isArray(headers)) return [];
  const forwarded = readHeaders(headers, UNREADABLE_VALUE);
  const toRow = ({ name, value }: ReadHeader, status: HeaderDiffStatus): HeaderDiffRow => ({ name, value, status });
  if (!Array.isArray(baseline)) return forwarded.map((header) => toRow(header, "unchanged"));

  const groups = new Map<string, BaselineGroup>();
  for (const header of readHeaders(baseline, "[unreadable baseline value]")) {
    const key = headerKey(header.name);
    let group = groups.get(key);
    if (!group) {
      group = { occurrences: [], unpaired: new Map(), paired: new Set() };
      groups.set(key, group);
    }
    const position = group.occurrences.push(header) - 1;
    if (header.unreadable) continue;
    const queue = group.unpaired.get(header.value);
    if (queue) queue.positions.push(position);
    else group.unpaired.set(header.value, { positions: [position], next: 0 });
  }

  const removedOf = (group: BaselineGroup | undefined): HeaderDiffRow[] =>
    (group?.occurrences ?? [])
      .filter((_, position) => !group?.paired.has(position))
      .map((header) => toRow(header, "removed"));

  const current = forwarded.map((header): { key: string; row: HeaderDiffRow } => {
    const key = headerKey(header.name);
    const group = groups.get(key);
    const queue = header.unreadable ? undefined : group?.unpaired.get(header.value);
    const position = queue?.positions[queue.next];
    if (!group || !queue || position === undefined) return { key, row: toRow(header, "added") };
    queue.next++;
    group.paired.add(position);
    return { key, row: toRow(header, "unchanged") };
  });

  const rows: HeaderDiffRow[] = [];
  const placed = new Set<string>();
  for (const { key, row } of current) {
    if (!placed.has(key)) {
      placed.add(key);
      for (const removed of removedOf(groups.get(key))) rows.push(removed);
    }
    rows.push(row);
  }
  for (const [key, group] of groups) {
    if (placed.has(key)) continue;
    for (const removed of removedOf(group)) rows.push(removed);
  }
  return rows;
}
