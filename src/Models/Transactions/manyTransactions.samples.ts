import type { Transaction } from "./types";

export interface ManyTransactionsOptions {
  /** Seed of the pseudo-random sequence: the same seed and count give the same transactions. */
  seed?: number;
  /** The instant the newest possible timestamp sits at. Defaults to a fixed date, so runs stay comparable. */
  now?: Date;
}

const APIS = [
  { name: "users-api", resources: ["users", "auth", "sessions"] },
  { name: "orders-api", resources: ["orders", "shipping", "payments"] },
  { name: "products-api", resources: ["products", "categories", "reviews"] },
  { name: "billing-api", resources: ["invoices", "customers", "plans"] },
];
const METHODS = ["GET", "GET", "GET", "POST", "PUT", "PATCH", "DELETE"];
const CLIENTS = ["Mobile App", "Website", "Admin Dashboard", "Partner API"];
const CACHE_STATUSES = ["hit", "miss", "stale", "bypass"] as const;
const TAG_KEYS = ["env", "team", "region"];
const TAG_VALUES = ["production", "staging", "alpha", "beta", "eu", "us", "payments", "search"];
const QUERY_KEYS = ["page", "limit", "sort", "q", "expand"];
const SUB_RESOURCES = ["profile", "items", "history", "settings"];

/** A small deterministic generator (mulberry32), so a run is reproducible. */
const randomFrom = (seed: number): (() => number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const SPAN_MS = 30 * 24 * 60 * 60 * 1000;
const DEFAULT_NOW = new Date("2025-06-01T12:00:00Z");

/**
 * `count` transactions that look like a busy console: URLs unique per transaction, with an id path
 * segment and a query string on most, timestamps in no particular order, and varied methods, statuses,
 * clients, cache statuses and tags. The same `seed` always yields the same transactions.
 */
export function manyTransactions(count: number, options: ManyTransactionsOptions = {}): Transaction[] {
  const { seed = 1, now = DEFAULT_NOW } = options;
  const random = randomFrom(seed);
  const pick = <T>(values: readonly T[]): T => values[Math.floor(random() * values.length)]!;

  return Array.from({ length: count }, (_, index): Transaction => {
    const api = pick(APIS);
    const resource = pick(api.resources);
    // The index ends every path, so URLs stay distinct whatever the other draws give.
    const segments = ["api", resource];
    if (random() < 0.4) segments.push(pick(SUB_RESOURCES));
    segments.push(String(1000 + index));
    const query = random() < 0.6 ? `?${pick(QUERY_KEYS)}=${Math.floor(random() * 1000)}` : "";

    const failed = random() < 0.1;
    const httpResponseStatusCode = failed ? pick([400, 404, 500, 503]) : pick([200, 200, 200, 201, 204, 301]);
    const tags: Record<string, string> = {};
    for (const key of TAG_KEYS) {
      if (random() < 0.5) tags[key] = pick(TAG_VALUES);
    }

    return {
      id: `tx-${index}`,
      url: `/${segments.join("/")}${query}`,
      httpRequestMethod: pick(METHODS),
      status: failed ? "Failed" : "Successful",
      httpResponseStatusCode,
      timestamp: new Date(now.getTime() - Math.floor(random() * SPAN_MS)).toISOString(),
      responseTime: Math.floor(random() * 1500) + 5,
      client: pick(CLIENTS),
      apiName: api.name,
      userAgentOriginal: "Generated/1.0",
      networkPeerAddress: `10.0.${Math.floor(random() * 256)}.${Math.floor(random() * 256)}`,
      cacheStatus: pick(CACHE_STATUSES),
      ...(Object.keys(tags).length > 0 ? { tags } : {}),
    };
  });
}
