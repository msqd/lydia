import type { FilterMeta } from "@msqd/lydia/Models/Filters";
import { splitRequestTarget } from "@msqd/lydia/Models/Http/requestTarget";

/**
 * The endpoint a URL, or a saved filter value, stands for: its path, scheme and host kept, query dropped, `/` when
 * the path is empty. Anything but a string is no endpoint. The one rule of the facet, the filter and the ticked state.
 */
export function endpointOf(value: unknown): string | undefined {
  return typeof value === "string" ? splitRequestTarget(value).path || "/" : undefined;
}

/**
 * The saved endpoint values as the facet ticks them: each one by the path offered for it, once. Options that are not
 * all paths are a consumer's own list, matched as written.
 */
export function tickedEndpoints(saved: string[], options: FilterMeta[]): string[] {
  if (options.some(({ name }) => endpointOf(name) !== name)) return saved;

  const offered = new Set(options.map(({ name }) => name));
  const ticked = saved.map((value) => {
    const path = endpointOf(value);
    return path !== undefined && offered.has(path) ? path : value;
  });

  return [...new Set(ticked)];
}
