import type { HttpHeader } from "@msqd/lydia/Models/Http/headers";

export type HeaderDiffStatus = "unchanged" | "removed" | "added";

export interface HeaderDiffRow extends HttpHeader {
  status: HeaderDiffStatus;
}

/**
 * Compares `headers` to `baseline`, name by name (case-insensitive, names kept as spelled). Within a
 * name, equal values pair first; the leftovers are removed (baseline only) or added (current only).
 * Rows follow the current order; a name's removed rows sit just before its first current row, or at
 * the end when the name is gone.
 */
export function diffHeaders(headers: HttpHeader[], baseline: HttpHeader[]): HeaderDiffRow[] {
  const unmatched = new Map<string, HttpHeader[]>();
  for (const header of baseline) {
    const key = header.name.toLowerCase();
    unmatched.set(key, [...(unmatched.get(key) ?? []), header]);
  }

  const current = headers.map((header): HeaderDiffRow => {
    const remaining = unmatched.get(header.name.toLowerCase()) ?? [];
    const pairedAt = remaining.findIndex(({ value }) => value === header.value);
    if (pairedAt === -1) return { ...header, status: "added" };
    remaining.splice(pairedAt, 1);
    return { ...header, status: "unchanged" };
  });

  const rows: HeaderDiffRow[] = [];
  const placed = new Set<string>();
  for (const row of current) {
    const key = row.name.toLowerCase();
    if (!placed.has(key)) {
      placed.add(key);
      for (const header of unmatched.get(key) ?? []) rows.push({ ...header, status: "removed" });
    }
    rows.push(row);
  }
  for (const [key, leftovers] of unmatched) {
    if (placed.has(key)) continue;
    for (const header of leftovers) rows.push({ ...header, status: "removed" });
  }
  return rows;
}
