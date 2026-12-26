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
 * Base transaction model representing an HTTP API transaction.
 *
 * Required is what a proxy knows when the request arrives. Every optional field, here and in the types that hold a
 * transaction's data, takes `null`, read as absent; so is a blank string or a value of another type. A `body` is the
 * exception: any JSON value is data, but for an empty string, which is no body.
 */
export interface Transaction {
  id: string;
  /** Absolute, or a path alone. It carries no credentials: remove them before handing it to Lydia. */
  url: string;
  /** The method received, even an unknown one (OpenTelemetry writes `_OTHER` there). */
  httpRequestMethod: string;
  /** `"Abandoned"`: the transaction never finished recording, so no end was recorded for it. */
  status?: "Successful" | "Pending" | "Failed" | "Abandoned" | null;
  /** Absent or `null` when no response status was recorded. */
  httpResponseStatusCode?: number | null;
  timestamp: string;
  /** Milliseconds. Absent or `null` when no duration was recorded. */
  responseTime?: number | null;
  client?: string | null;
  apiName?: string | null;
  /**
   * Arbitrary key/value annotations. HARP populates these from `x-harp-*` request
   * headers, so both halves carry meaning and the value must not be discarded.
   */
  tags?: Record<string, string> | null;
  userAgentOriginal?: string | null;
  /**
   * The machine that opened the connection to the proxy: behind a load balancer, that is the load balancer, not the
   * original client.
   */
  networkPeerAddress?: string | null;
  cached?: boolean | null;
  cacheStatus?: CacheStatus | null;
  /**
   * TPDEX performance score, 0-100. Absent while a transaction is still running,
   * since there is nothing to score yet. Never substitute a value for absence: a
   * fabricated score is indistinguishable from a measured one. When absent and a
   * score is needed, derive it with `calculateTpdexScore(responseTime)`, only
   * where there is a response time and the transaction was not abandoned.
   */
  tpdex?: number | null;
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
  baselineHeaders?: HttpHeader[] | null;
  /** The body in memory. A body kept elsewhere, or a text body, goes through `source`. */
  body?: HttpBody | null;
  /** @deprecated Give a `mediaType`: it decides the kind of the body. Kept for 0.x. */
  contentType?: ContentType | null;
  /** Media type of the body, such as `application/json; charset=utf-8`; it decides how the body is shown. */
  mediaType?: string | null;
  /** A body kept by the consumer, shown when there is no in-memory `body`. */
  source?: ContentSource | null;
  size?: number | null;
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
