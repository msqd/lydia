import type { ContentSource, HttpBody } from "@msqd/lydia/Models/Http/body";
import type { HttpHeader } from "@msqd/lydia/Models/Http/headers";
import type { MediaTypeKind } from "@msqd/lydia/Models/Http/mediaType";

/**
 * HTTP content types for request/response bodies
 */
export type ContentType = MediaTypeKind;

/** How the cache answered a request. */
export type CacheStatus = "hit" | "miss" | "stale" | "bypass";

/**
 * Base transaction model representing an HTTP API transaction
 */
export interface Transaction {
  id: string;
  url: string;
  method: string;
  /** `"Abandoned"`: the transaction never finished recording, so no end was recorded for it. */
  status: "Successful" | "Pending" | "Failed" | "Abandoned";
  /** Absent or `null` when no response status was recorded. */
  statusCode?: number | null;
  timestamp: string;
  /** Milliseconds. Absent or `null` when no duration was recorded. */
  responseTime?: number | null;
  client: string;
  apiName?: string;
  /**
   * Arbitrary key/value annotations. HARP populates these from `x-harp-*` request
   * headers, so both halves carry meaning and the value must not be discarded.
   */
  tags?: Record<string, string>;
  userAgent?: string;
  remoteAddress?: string;
  cached?: boolean;
  cacheStatus?: CacheStatus;
  /**
   * TPDEX performance score, 0-100. Absent while a transaction is still running,
   * since there is nothing to score yet. Never substitute a value for absence: a
   * fabricated score is indistinguishable from a measured one. When absent and a
   * score is needed, derive it with `calculateTpdexScore(responseTime)`, only
   * where there is a response time and the transaction was not abandoned.
   */
  tpdex?: number;
}

/**
 * Flags such as "favorite" are deliberately absent from this model. They are per-user
 * state, not transaction data: HARP keys them by (user, transaction, flag) in a separate
 * table and mutates them through their own endpoint. A transaction payload cannot carry
 * them, so they cannot be read from or filtered on one.
 */

/**
 * HTTP message (request or response) with headers and body
 */
export interface HttpMessage {
  /**
   * The headers as forwarded by the proxy. A value that is not a string shows as text: a number, a bigint, a boolean,
   * `null` or `undefined` as `String` writes it, anything else as JSON, and as unreadable when JSON cannot write it in
   * full, such as a circular object. An entry with no string `name` is skipped, and anything but an array reads as no
   * headers.
   */
  headers: HttpHeader[];
  /**
   * The headers as received by the proxy, before it changed them. When given, `headers` are shown as a diff against
   * them; an empty array marks every header as added, and anything but an array counts as absent. Values are read as
   * those of `headers` and compared as that text (`42` equals `"42"`); an unreadable one never reads as unchanged.
   */
  baselineHeaders?: HttpHeader[];
  /** The body in memory. A body kept elsewhere, or a text body, goes through `source`. */
  body?: HttpBody;
  /** @deprecated Give a `mediaType`: it decides the kind of the body. Kept for 0.x. */
  contentType?: ContentType;
  /** Media type of the body, such as `application/json; charset=utf-8`; it decides how the body is shown. */
  mediaType?: string;
  /** A body kept by the consumer, shown when there is no in-memory `body`. */
  source?: ContentSource;
  size?: number;
}

/**
 * Detailed transaction model with HTTP request and response details
 */
export interface DetailedTransaction extends Transaction {
  request: HttpMessage;
  /** Absent or `null` when there is no response: none received yet, or none recorded. */
  response?: HttpMessage | null;
  /**
   * Time to first byte, in milliseconds: how long until the response started, a part of `responseTime`. Absent,
   * `null`, negative or not a finite number: none was recorded.
   */
  ttfb?: number | null;
}
