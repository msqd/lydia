import type { FilterMeta } from "@msqd/lydia/Models/Filters";
import { splitRequestTarget } from "@msqd/lydia/Models/Http/requestTarget";

/** A scheme and a host with nothing after them: an absolute URL whose path is empty. */
const BARE_ORIGIN = /^[a-z][a-z\d+.-]*:\/\/[^/\\?#\s]+$/i;

/**
 * The endpoint a URL, or a saved filter value, stands for: its path, scheme and host kept, query dropped, `/` when
 * the path is empty, after the host of an absolute URL too. Anything but a string is no endpoint. The one rule of the
 * facet, the filter and the ticked state.
 */
export function endpointOf(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const { path } = splitRequestTarget(value);
  return path === "" || BARE_ORIGIN.test(path) ? `${path}/` : path;
}

/** How an endpoint may be offered: `https://h/` also as `https://h`, which a server may send as written. */
function spellingsOf(endpoint: string): string[] {
  const bare = endpoint.slice(0, -1);
  return endpoint.endsWith("/") && BARE_ORIGIN.test(bare) ? [endpoint, bare] : [endpoint];
}

/**
 * The saved endpoint values as the facet ticks them, each once: a value offered as written is ticked as written; else
 * its endpoint is, if that is offered (`https://h` standing for `https://h/`); else it stays as saved.
 */
export function tickedEndpoints(saved: string[], options: FilterMeta[]): string[] {
  const offered = new Set(options.map(({ name }) => name));
  const ticked = saved.map((value) => {
    if (offered.has(value)) return value;
    const endpoint = endpointOf(value);
    if (endpoint === undefined) return value;
    return spellingsOf(endpoint).find((spelling) => offered.has(spelling)) ?? value;
  });

  return [...new Set(ticked)];
}
