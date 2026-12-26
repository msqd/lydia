import { nonBlank } from "@msqd/lydia/Models/Http/nonBlank";
import { statusCodeOf } from "./fields";
import type { CacheStatus, Transaction } from "./types";

/**
 * How a transaction is encoded into the values its facets offer.
 *
 * These three encodings are shared by `deriveTransactionFacets`, which produces the vocabulary,
 * and `filterTransactions`, which consumes selections from it. They have to agree: if a facet
 * offers a value the filter cannot match, or the filter accepts one the facet never offers,
 * nothing throws and nobody finds out. Two copies would drift silently, so there is one.
 */

/** The class token of a status code: `404` is in class `"4"`. */
export const statusClassOf = (statusCode: number): string => String(Math.floor(statusCode / 100));

/**
 * The status tokens a transaction answers to (ADR 0002): its class (`"4"`), its code (`"404"`), and
 * `failure`, which is the transaction's own status and not a code. Without a status code it has no
 * class and no code.
 */
export const statusGroupsOf = ({ httpResponseStatusCode, status }: Transaction): string[] => {
  const code = statusCodeOf(httpResponseStatusCode);
  const tokens = code === undefined ? [] : [statusClassOf(code), String(code)];

  if (status === "Failed") {
    tokens.push("failure");
  }

  return tokens;
};

/** `"4xx"` (in any case) is a label, not a value; a consumer that passes it means the class `"4"`. */
export const canonicalStatusToken = (value: string): string => value.replace(/^([1-5])xx$/i, "$1");

const statusToken = /^(?:[1-5]|[1-5]\d\d|-[1-5]\d\d|failure)$/;

export interface StatusSelection {
  classes: string[];
  codes: string[];
  /** Codes excluded from a class that is selected whole. */
  excluded: string[];
  failure: boolean;
}

/**
 * Reads status tokens into what they select. A value outside the vocabulary is reported with
 * `console.error` and ignored, never dropped in silence: this runs during render, where a stale URL
 * must not crash the page, and the report is how the typo or stale value gets found.
 *
 * A code beside its own class reads as the class, and an exclusion only means something beside its
 * class, so both are dropped (ADR 0002, "Reading a filter").
 */
export function parseStatusSelection(values: string[]): StatusSelection {
  const tokens = values.map(canonicalStatusToken).filter((token, index) => {
    if (statusToken.test(token)) {
      return true;
    }
    console.error(
      `Unknown status value "${values[index]}" ignored: expected a class ("4"), a code ("404"), an exclusion ("-404") or "failure".`,
    );
    return false;
  });

  const classes = tokens.filter((token) => token.length === 1);
  const beside = (code: string) => classes.some((statusClass) => code.startsWith(statusClass));

  return {
    classes,
    codes: tokens.filter((token) => token.length === 3 && !beside(token)),
    excluded: tokens.filter((token) => token.startsWith("-") && beside(token.slice(1))).map((token) => token.slice(1)),
    failure: tokens.includes("failure"),
  };
}

const cacheStatuses = ["hit", "miss", "stale", "bypass"] as const satisfies readonly CacheStatus[];

// Compile-time exhaustiveness: fails if a status is added to `CacheStatus` and not listed above.
type MissingCacheStatus = Exclude<CacheStatus, (typeof cacheStatuses)[number]>;
const allCacheStatusesListed: MissingCacheStatus extends never ? true : false = true;
void allCacheStatusesListed;

/**
 * Cache status, folding the legacy `cached` boolean into the status it stands for.
 *
 * A transaction that reported nothing resolves to `unknown`, not to `miss`. "Nothing is known" and
 * "the cache was consulted and did not have it" are different facts, and only the second is a miss;
 * calling absence a miss makes a claim the transaction never made. An explicit `cached: false` is
 * a claim, and stays a miss; any non-boolean `cached` (`null`, `0`, `""`) reads as absent. A blank
 * `cacheStatus`, or one that is not a string, is absent too; any other outside the four known ones is `unknown`.
 */
export const effectiveCacheStatus = (
  transaction: Pick<Transaction, "cacheStatus" | "cached">,
): CacheStatus | "unknown" => {
  const reported = nonBlank(transaction.cacheStatus) as CacheStatus | undefined;

  if (reported !== undefined) {
    return cacheStatuses.includes(reported) ? reported : "unknown";
  }

  if (typeof transaction.cached !== "boolean") {
    return "unknown";
  }

  return transaction.cached ? "hit" : "miss";
};

const hasTagText = (value: unknown) =>
  typeof value === "string" || typeof value === "boolean" || Number.isFinite(value);

/**
 * The tags a transaction carries, as entries. Consumer data: anything but an object, `null` and an array included,
 * reads as no tags rather than as keys made up from its indexes. A tag whose value is not a string, a finite number
 * or a boolean is left out.
 */
export const tagEntriesOf = (tags: Transaction["tags"] | null): [string, string][] =>
  typeof tags === "object" && tags !== null && !Array.isArray(tags)
    ? Object.entries(tags).flatMap<[string, string]>(([key, value]) =>
        hasTagText(value) ? [[key, String(value)]] : [],
      )
    : [];

/** Tags as `key=value` pairs: the key carries the meaning, so a bare value would conflate keys. */
export const tagPairsOf = (transaction: Transaction): string[] =>
  tagEntriesOf(transaction.tags).map(([key, value]) => `${key}=${value}`);

/** Status classes a facet may offer, in reading order. Anything outside this is not offered. */
export const statusClassOrder = ["1", "2", "3", "4", "5"];

/** Cache statuses a facet may offer, in reading order. `unknown` sits last: it is an absence. */
export const cacheStatusOrder = ["hit", "miss", "stale", "bypass", "unknown"];
