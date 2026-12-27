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
 * The saved endpoint values as the facet ticks them, each once: a value offered as written is ticked as written; else
 * its path is, if that is offered; else it stays as saved.
 */
export function tickedEndpoints(saved: string[], options: FilterMeta[]): string[] {
  const offered = new Set(options.map(({ name }) => name));
  const ticked = saved.map((value) => {
    if (offered.has(value)) return value;
    const path = endpointOf(value);
    return path !== undefined && offered.has(path) ? path : value;
  });

  return [...new Set(ticked)];
}
