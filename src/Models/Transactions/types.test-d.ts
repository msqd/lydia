import type { ContentSource, HttpBody } from "@msqd/lydia/Models/Http/body";
import type { OverviewTransaction } from "./Overview";
import type { DetailedTransaction, HttpMessage, Transaction } from "./types";

/**
 * What the domain types promise consumers, checked by the compiler (`pnpm types`).
 *
 * Both are closed: reading a field they do not declare is an error, so a typo is caught and
 * the model can grow without that growth being a break.
 */
declare const transaction: Transaction;
declare const detailed: DetailedTransaction;

// @ts-expect-error `unknownField` is not on Transaction
transaction.unknownField;

// @ts-expect-error `unknownField` is not on DetailedTransaction
detailed.unknownField;

// What a transaction that never finished may lack.
transaction.statusCode satisfies number | null | undefined;
transaction.responseTime satisfies number | null | undefined;
// @ts-expect-error a status code may be absent
transaction.statusCode satisfies number;
// @ts-expect-error a response time may be absent
transaction.responseTime satisfies number;
detailed.ttfb satisfies number | null | undefined;
// @ts-expect-error a time to first byte may be absent
detailed.ttfb satisfies number;
// @ts-expect-error the time to first byte belongs to the detail
transaction.ttfb;
// A response may be absent from the detail; a request may not.
detailed.response satisfies HttpMessage | null | undefined;
// @ts-expect-error a response may be absent
detailed.response satisfies HttpMessage;
({ ...detailed, response: null }) satisfies DetailedTransaction;
({
  id: "1",
  url: "/",
  method: "GET",
  status: "Pending",
  timestamp: "",
  client: "",
  request: { headers: [] },
}) satisfies DetailedTransaction;
detailed.request satisfies HttpMessage;
"Abandoned" satisfies Transaction["status"];
({ id: "1", url: "/", method: "GET", status: "Abandoned", timestamp: "", client: "" }) satisfies Transaction;

/** A body is the captured document or text, never `any`. */
declare const message: HttpMessage;
message.body satisfies HttpBody | null | undefined;
// @ts-expect-error a body is not assumed to be a string
message.body.toUpperCase();

/** A generated type writes `string | null`: every optional field takes `null`, read as absent. */
type RefusingNull<T> = {
  [K in keyof T]-?: Record<string, never> extends Pick<T, K> ? (null extends T[K] ? never : K) : never;
}[keyof T];

declare const refusing: {
  transaction: RefusingNull<Transaction>;
  detailed: RefusingNull<DetailedTransaction>;
  message: RefusingNull<HttpMessage>;
  overview: RefusingNull<OverviewTransaction>;
  source: RefusingNull<ContentSource>;
};
refusing satisfies Record<keyof typeof refusing, never>;

// What a proxy knows when the request arrives is enough.
({ id: "1", url: "/", method: "GET", timestamp: "" }) satisfies Transaction;
({ id: "1", url: "/", method: "GET", timestamp: "", request: { headers: [] } }) satisfies DetailedTransaction;
// @ts-expect-error a status may be absent
transaction.status satisfies string;
// @ts-expect-error a client may be absent
transaction.client satisfies string;
