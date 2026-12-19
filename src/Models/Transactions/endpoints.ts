import { splitRequestTarget } from "@msqd/lydia/Models/Http/requestTarget";
import { MAX_TREE_DEPTH } from "./treeDepth";
import type { Transaction } from "./types";

/** Name under which transactions whose `apiName` is no name, as `apiNameOf` decides, are grouped. */
export const UNKNOWN_API = "unknown-api";

export type EndpointNodeType = "api" | "folder" | "endpoint";

/** A node of the endpoint tree: an API, then the path segments below it. */
export interface Selection {
  type: EndpointNodeType;
  apiName: string;
  segments: string[];
}

/** How many transactions an API holds at exactly one path: what a server returns to draw the endpoint tree. */
export interface EndpointCount {
  apiName: string;
  /** Path segments below the API, empty for transactions at the API root. */
  segments: string[];
  count: number;
}

const SCHEME_AND_HOST = /^[a-z][a-z0-9+.-]*:\/\/[^/]*/i;

// Whitespace as `\s` matches it and C0 controls, in any mix: one test, so no mix escapes both.
// biome-ignore lint/suspicious/noControlCharactersInRegex: the range is the C0 control characters on purpose
const NO_NAME = /^[\s\u0000-\u001f]*$/;

/**
 * The API name a raw value stands for, kept verbatim, or the unknown API when it is no name: not a string, or
 * empty once whitespace (Unicode spaces, no-break included, and line terminators) and C0 controls (U+0000 to
 * U+001F) are ignored, in any mix. Other invisible characters, such as a zero-width space, still make a name.
 * The one rule of the tree and of the in-memory wiring.
 */
export function apiNameOf(value: unknown): string {
  return typeof value === "string" && !NO_NAME.test(value) ? value : UNKNOWN_API;
}

/** The API a transaction is listed under: its `apiName` through `apiNameOf`. */
export function apiOf(transaction: Transaction): string {
  return apiNameOf(transaction.apiName);
}

/** Path segments of the request target: no query, no scheme or host. Never throws. */
export function segmentsOf(transaction: Transaction): string[] {
  const { path } = splitRequestTarget(transaction.url);
  return path.replace(SCHEME_AND_HOST, "").split("/").filter(Boolean);
}

/** Whether the transaction sits at or below the selected node, by whole segments. */
export function isUnder(transaction: Transaction, selection: Pick<Selection, "apiName" | "segments">): boolean {
  if (apiOf(transaction) !== selection.apiName) return false;
  const segments = segmentsOf(transaction);
  // A node deeper than the tree is a folded leaf: it stands for one exact path.
  if (selection.segments.length > MAX_TREE_DEPTH && segments.length !== selection.segments.length) return false;
  return selection.segments.every((segment, index) => segments[index] === segment);
}

/** Counts the transactions per API and exact path: the in-memory way to build the `endpoints` a tree takes. */
export function endpointsOf(transactions: Transaction[]): EndpointCount[] {
  const counts = new Map<string, EndpointCount>();
  for (const transaction of transactions) {
    const apiName = apiOf(transaction);
    const segments = segmentsOf(transaction);
    const key = JSON.stringify([apiName, segments]);
    const known = counts.get(key);
    if (known) known.count++;
    else counts.set(key, { apiName, segments, count: 1 });
  }
  return [...counts.values()];
}
