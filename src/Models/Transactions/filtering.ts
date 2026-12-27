import {
  type DateRangeFilter,
  type Filters,
  type MinMaxFilter,
  readArray,
  readDates,
  readRange,
  resolveDateRange,
} from "@msqd/lydia/Models/Filters";
import { DATE_PRESET_KEYS, isPresetKey } from "@msqd/lydia/Models/Filters/dateRange";
import { effectiveCacheStatus, parseStatusSelection, statusClassOf, tagPairsOf } from "./encoding";
import { endpointOf } from "./endpointFilter";
import { readApiName, statusCodeOf, tpdexOf } from "./fields";
import type { Transaction } from "./types";

export interface TransactionCriteria {
  /** Facet selections, in the shape the facet components produce. */
  filters?: Filters;
  /** Free text term, matched against the fields the search placeholder promises. */
  search?: string;
  /** The instant a relative `time` preset (`"24h"`) ends at. Defaults to the current time. */
  now?: Date;
}

/**
 * Fields the search term is matched against. Deliberately explicit: scanning every value of a
 * transaction matched ids, raw timestamps and the string "[object Object]", none of which a user
 * typing in a search box is looking for.
 */
const searchableValues = (transaction: Transaction) => [
  transaction.url,
  transaction.httpRequestMethod,
  String(statusCodeOf(transaction.httpResponseStatusCode) ?? ""),
  readApiName(transaction.apiName) ?? "",
];

/**
 * Values outside the status vocabulary are reported and ignored. A selection that names no class,
 * code or failure (only unknown values, or exclusions, which mean nothing alone) does not filter.
 */
const statusMatcher = (selected: string[]): ((transaction: Transaction) => boolean) => {
  const { classes, codes, excluded, failure } = parseStatusSelection(selected);

  if (classes.length + codes.length === 0 && !failure) {
    return () => true;
  }

  return ({ status, httpResponseStatusCode }) => {
    if (failure && status === "Failed") return true;
    const read = statusCodeOf(httpResponseStatusCode);
    if (read === undefined) return false;

    const code = String(read);

    return codes.includes(code) || (classes.includes(statusClassOf(read)) && !excluded.includes(code));
  };
};

const expectedPresets = `${DATE_PRESET_KEYS.map((key) => `"${key}"`).join(", ")} or "custom"`;

const matchesNothing = () => false;

/** A bound as the criterion writes it: a non-empty string. */
const isWritten = (bound: string | undefined) => bound !== undefined && bound !== "";

/**
 * The time of a `Date`, from any realm, or `NaN`. The brand check of `Date.prototype.getTime` throws on anything
 * else, a `Symbol.toStringTag` forgery included.
 */
const timeOf = (value: unknown): number => {
  try {
    return Date.prototype.getTime.call(value);
  } catch {
    return Number.NaN;
  }
};

/**
 * The `time` criterion as a matcher, resolved once through `resolveDateRange`: day, hour, preset and stored
 * `from`/`to` ranges follow one rule, `[from, to)`. A criterion with no bound filters nothing. One the resolver
 * cannot honour (an unknown preset, a bound it dropped as not a date, a reversed range) is reported with
 * `console.error` and matches nothing: ignoring it would show every transaction under a filter that looks active.
 */
const timeMatcher = (range: DateRangeFilter, now: Date | undefined): ((transaction: Transaction) => boolean) => {
  const { preset } = range;
  const hasPreset = isWritten(preset) && preset !== "custom";

  if (hasPreset) {
    // A preset key resolves to a range whatever the other fields hold; any other name is unknown.
    if (!isPresetKey(preset)) {
      console.error(`Unknown time preset "${preset}": expected ${expectedPresets}.`);
      return matchesNothing;
    }

    if (now !== undefined && !Number.isFinite(timeOf(now))) {
      console.error("Invalid `now` in the criteria: expected a valid Date, the time preset cannot be resolved.");
      return matchesNothing;
    }
  }

  // Rebuilt in this realm: the resolver reads local date fields, which a Date of another realm may not offer.
  const { from, to } = resolveDateRange(range, now === undefined ? undefined : new Date(timeOf(now)));
  // A bound the criterion writes that the resolver dropped is unusable, so is a reversed range (both dropped).
  const dropped =
    !hasPreset &&
    ((!from && (isWritten(range.startDate) || isWritten(range.from))) ||
      (!to && (isWritten(range.endDate) || isWritten(range.to))));

  if (dropped) {
    console.error(
      `Unusable time range ${JSON.stringify(range)}: a bound is not a valid date or the range is reversed.`,
    );
    return matchesNothing;
  }

  const start = from ? new Date(from).getTime() : undefined;
  const end = to ? new Date(to).getTime() : undefined;

  // The resolver formats years outside 1000-9999 into strings that parse to NaN, which no comparison rejects.
  if ((start !== undefined && !Number.isFinite(start)) || (end !== undefined && !Number.isFinite(end))) {
    console.error(`Unusable time range ${JSON.stringify(range)}: a resolved bound is not a finite time.`);
    return matchesNothing;
  }

  return (transaction) => {
    const timestamp = new Date(transaction.timestamp).getTime();

    if (!Number.isFinite(timestamp)) {
      return start === undefined && end === undefined;
    }

    return !((start !== undefined && timestamp < start) || (end !== undefined && timestamp >= end));
  };
};

/**
 * A transaction that has not ended carries no score. Substituting one would make a fabricated
 * score indistinguishable from a measured one, so an absent score matches no bounded range.
 */
const matchesTpdex = (transaction: Transaction, range: MinMaxFilter) => {
  const score = tpdexOf(transaction.tpdex);

  if (score === undefined) {
    return false;
  }

  if (range.min !== undefined && score < range.min) {
    return false;
  }

  return !(range.max !== undefined && score > range.max);
};

const matchesTags = (transaction: Transaction, selected: string[]) => {
  const pairs = tagPairsOf(transaction);

  return selected.some((pair) => pairs.includes(pair));
};

/**
 * Applies facet selections and a search term to a list of transactions, in memory.
 *
 * This is the fallback for consumers with no filtering backend, not the recommended path: a
 * consumer that fetches transactions from a server filters, searches and paginates there, where
 * the whole dataset is. Filtering a page of results client-side narrows only that page.
 *
 * An inactive facet does not filter, so a transaction the facets say nothing about stays in the
 * default view. `flags` are per-user state kept outside the transaction payload, so no transaction
 * can answer them and the facet is ignored here.
 */
export function filterTransactions(transactions: Transaction[], criteria: TransactionCriteria): Transaction[] {
  const { filters = {}, search = "", now } = criteria;
  const term = search.trim().toLowerCase();

  const endpoints = new Set(readArray(filters, "endpoint").map(endpointOf));
  const methods = readArray(filters, "method");
  const matchesStatus = statusMatcher(readArray(filters, "status"));
  const cacheStatuses = readArray(filters, "cacheStatus");
  const tags = readArray(filters, "tags");
  const matchesTime = timeMatcher(readDates(filters, "time"), now);
  const tpdex = readRange(filters, "tpdex");
  const boundedTpdex = tpdex.min !== undefined || tpdex.max !== undefined;

  return transactions.filter((transaction) => {
    if (term && !searchableValues(transaction).some((value) => value.toLowerCase().includes(term))) {
      return false;
    }

    if (endpoints.size > 0 && !endpoints.has(endpointOf(transaction.url))) {
      return false;
    }

    if (methods.length > 0 && !methods.includes(transaction.httpRequestMethod)) {
      return false;
    }

    if (!matchesStatus(transaction)) {
      return false;
    }

    if (cacheStatuses.length > 0 && !cacheStatuses.includes(effectiveCacheStatus(transaction))) {
      return false;
    }

    if (tags.length > 0 && !matchesTags(transaction, tags)) {
      return false;
    }

    if (!matchesTime(transaction)) {
      return false;
    }

    return !(boundedTpdex && !matchesTpdex(transaction, tpdex));
  });
}
