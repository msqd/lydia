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

export interface GroupSegmentOptions {
  /**
   * Replaces a path segment by the name of its group, so that the paths sharing that name are one node of the
   * tree: pass `groupIds` to group ids, or a function of yours, for example
   * `(segment) => (segment.startsWith("usr_") ? "{user}" : groupIds(segment))`. It is called with each segment
   * of the path, before the tree folds a deep one. A segment is kept as is when the function returns anything
   * but a string, a blank one (only whitespace and C0 controls) or one holding a `/`.
   *
   * `endpointsOf` always needs it: it builds the tree. A node selected in a grouped tree holds the group's name,
   * which no raw path matches, so give the same function to `isUnder` too, or, in its place, to the in-memory
   * hook. Omitted, segments are kept as written.
   */
  groupSegment?: (segment: string) => string;
}

// Ids are told by what they do not hold: a repetition anchored at both ends overflows the regex engine's stack
// on a segment of millions of characters.
const NOT_A_DIGIT = /\D/;
const NOT_HEX_OR_DASH = /[^\da-f-]/i;
// A ULID, whose first character is at most 7.
const ULID = /^[0-7][\da-hjkmnp-tv-z]{25}$/i;

// Digits alone; 20 or more hexadecimal characters and dashes with a digit (UUID, ObjectId, hashes); a ULID.
function isId(segment: string): boolean {
  if (segment !== "" && !NOT_A_DIGIT.test(segment)) return true;
  if (segment.length >= 20 && !NOT_HEX_OR_DASH.test(segment) && /\d/.test(segment)) return true;
  return ULID.test(segment);
}

/**
 * A `groupSegment` for ids: returns `{id}` for digits alone, for 20 or more hexadecimal characters and dashes
 * holding a digit (UUIDs included) and for a ULID, any other segment as is (`v1`, `2024-01`, `cafe`).
 *
 * It reads the segment alone, so a year is grouped too: `/blog/2024` becomes `/blog/{id}`. To keep years, pass
 * `(segment) => (/^(19|20)\d\d$/.test(segment) ? segment : groupIds(segment))`.
 */
export function groupIds(segment: string): string {
  return isId(segment) ? "{id}" : segment;
}

/** Path segments of the request target: no query, no scheme or host. Never throws. */
export function segmentsOf(transaction: Transaction): string[] {
  const { path } = splitRequestTarget(transaction.url);
  return path.replace(SCHEME_AND_HOST, "").split("/").filter(Boolean);
}

/** The segments a transaction is listed under: those of its path, each through `groupSegment` when given. */
function treeSegmentsOf(transaction: Transaction, { groupSegment }: GroupSegmentOptions): string[] {
  const segments = segmentsOf(transaction);
  if (!groupSegment) return segments;
  return segments.map((segment) => {
    const group: unknown = groupSegment(segment);
    return typeof group === "string" && !NO_NAME.test(group) && !group.includes("/") ? group : segment;
  });
}

/** Whether the transaction sits at or below the selected node, by whole segments. */
export function isUnder(
  transaction: Transaction,
  selection: Pick<Selection, "apiName" | "segments">,
  options: GroupSegmentOptions = {},
): boolean {
  if (apiOf(transaction) !== selection.apiName) return false;
  const segments = treeSegmentsOf(transaction, options);
  // A node deeper than the tree is a folded leaf: it stands for one exact path.
  if (selection.segments.length > MAX_TREE_DEPTH && segments.length !== selection.segments.length) return false;
  return selection.segments.every((segment, index) => segments[index] === segment);
}

/** Counts the transactions per API and exact path: the in-memory way to build the `endpoints` a tree takes. */
export function endpointsOf(transactions: Transaction[], options: GroupSegmentOptions = {}): EndpointCount[] {
  const counts = new Map<string, EndpointCount>();
  for (const transaction of transactions) {
    const apiName = apiOf(transaction);
    const segments = treeSegmentsOf(transaction, options);
    const key = JSON.stringify([apiName, segments]);
    const known = counts.get(key);
    if (known) known.count++;
    else counts.set(key, { apiName, segments, count: 1 });
  }
  return [...counts.values()];
}
