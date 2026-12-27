import type { HttpHeader } from "@msqd/lydia/Models/Http/headers";
import type { Conforms } from "./conforms";
import type { OverviewTransaction } from "./Overview";
import type { DetailedTransaction, HttpMessage, Transaction } from "./types";

/**
 * What `Conforms` refuses and lets through, checked by the compiler (`pnpm types`). Every alias is exported, so that
 * `noUnusedLocals` cannot be the error an expectation is met by.
 */

// The example of ADR 4: a backend with its own names.
interface components {
  schemas: {
    Transaction: {
      id: string;
      url: string;
      timestamp: string;
      method: string;
      status: "ok" | "error" | "running";
      status_code: number | null;
      response_time: number | null;
      shard: number;
    };
  };
}

type ApiTransaction = components["schemas"]["Transaction"];

const outcomes = { ok: "Successful", error: "Failed", running: "Pending" } as const satisfies Record<
  ApiTransaction["status"],
  Transaction["status"]
>;

export const toTransaction = ({ method, status, status_code, response_time, ...rest }: ApiTransaction) => ({
  ...rest, // id, url and timestamp, plus the consumer's own fields
  httpRequestMethod: method,
  status: outcomes[status],
  httpResponseStatusCode: status_code,
  responseTime: response_time,
});

type Absent =
  | "apiName"
  | "cached"
  | "cacheStatus"
  | "client"
  | "networkPeerAddress"
  | "tags"
  | "tpdex"
  | "userAgentOriginal";
export type MyTransaction = Conforms<Transaction, ReturnType<typeof toTransaction>, Absent>;

// It is the type it was given, the consumer's own fields included.
declare const mine: MyTransaction;
mine.shard satisfies number;

export const withoutStatusCode = ({ method, status, status_code, response_time, ...rest }: ApiTransaction) => ({
  ...rest,
  httpRequestMethod: method,
  status: outcomes[status],
  responseTime: response_time,
});
// @ts-expect-error `httpResponseStatusCode` is missing
export type WithoutStatusCode = Conforms<Transaction, ReturnType<typeof withoutStatusCode>, Absent>;

export const withTheOldName = ({ method, status, status_code, response_time, ...rest }: ApiTransaction) => ({
  ...rest,
  httpRequestMethod: method,
  status: outcomes[status],
  statusCode: status_code,
  responseTime: response_time,
});
// @ts-expect-error `statusCode` does not stand for `httpResponseStatusCode`
export type WithTheOldName = Conforms<Transaction, ReturnType<typeof withTheOldName>, Absent>;

// A status added to the backend fails on the mapping.
// @ts-expect-error no outcome for `timeout`
export const incomplete = { ok: "Successful", error: "Failed", running: "Pending" } as const satisfies Record<
  ApiTransaction["status"] | "timeout",
  Transaction["status"]
>;

/** What a proxy knows when the request arrives, and nothing else. */
type Minimal = { id: string; url: string; timestamp: string; httpRequestMethod: string };
type Optional = Exclude<keyof Transaction, keyof Minimal>;

// A field is given, or listed in `Absent`.
export type AllListed = Conforms<Transaction, Minimal, Optional>;
export type Given = Conforms<Transaction, Minimal & { client: string }, Exclude<Optional, "client">>;
export type GivenAsOptional = Conforms<Transaction, Minimal & { client?: string }, Exclude<Optional, "client">>;
export type GivenAsNull = Conforms<Transaction, Minimal & { client: null }, Exclude<Optional, "client">>;
export type GivenAndListed = Conforms<Transaction, Minimal & { client: string }, Optional>;
// @ts-expect-error `client` is neither there nor listed
export type NeitherGivenNorListed = Conforms<Transaction, Minimal, Exclude<Optional, "client">>;
// @ts-expect-error without `Absent`, every field is expected
export type NothingListed = Conforms<Transaction, Minimal>;

// `Absent` takes names of the base only.
// @ts-expect-error `statsCode` is not a field
export type UnknownName = Conforms<Transaction, Minimal, Optional | "statsCode">;

// Listing a required field does not excuse it.
// @ts-expect-error `id` is required, listed or not
export type RequiredListed = Conforms<Transaction, Omit<Minimal, "id">, Optional | "id">;
// @ts-expect-error `request` is required on a detail, listed or not
export type RequestListed = Conforms<DetailedTransaction, Minimal, Optional | "request" | "response" | "ttfb">;
// Listed and there, the entry changes nothing: the type of `Absent` is `keyof Base`.
export type RequiredListedAndGiven = Conforms<Transaction, Minimal, Optional | "id">;

// The type of each field is checked, listed in `Absent` or not.
// @ts-expect-error a required field cannot be optional
export type OptionalWhereRequired = Conforms<Transaction, Omit<Minimal, "id"> & { id?: string }, Optional>;
// @ts-expect-error a required field takes no `null`
export type NullWhereRequired = Conforms<Transaction, Omit<Minimal, "id"> & { id: string | null }, Optional>;
// @ts-expect-error `url` is a string
export type WiderType = Conforms<Transaction, Omit<Minimal, "url"> & { url: string | number }, Optional>;
// @ts-expect-error `client` is a string
export type WrongAndListed = Conforms<Transaction, Minimal & { client: number }, Optional>;
export type ExtraField = Conforms<Transaction, Minimal & { shard: number }, Optional>;

// An interface is checked as an alias is.
interface MinimalInterface extends Minimal {
  shard: number;
}
export type FromInterface = Conforms<Transaction, MinimalInterface, Optional>;
// @ts-expect-error `client` is neither there nor listed
export type FromInterfaceMissing = Conforms<Transaction, MinimalInterface, Exclude<Optional, "client">>;

// In a union, each member is checked, and a field is given when every member has it.
type WithClient = Minimal & { client: string };
type WithApiName = Minimal & { apiName: string };
export type Union = Conforms<Transaction, WithClient | WithApiName, Optional>;
export type SharedByAll = Conforms<Transaction, WithClient | (WithClient & WithApiName), Exclude<Optional, "client">>;
// @ts-expect-error one member has no `client`
export type InOneMemberOnly = Conforms<Transaction, WithClient | WithApiName, Exclude<Optional, "client">>;
// @ts-expect-error one member has a wrong `httpResponseStatusCode`
export type WrongMember = Conforms<Transaction, Minimal | (Minimal & { httpResponseStatusCode: string }), Optional>;

// Limit: one type at a time. Nothing inside `request` is expected, so `HttpMessage` has its own line.
type Detail = Minimal & { request: { headers: HttpHeader[]; bdoy: string } };
export type MisnamedInside = Conforms<DetailedTransaction, Detail, Optional | "response" | "ttfb">;
// @ts-expect-error on its own line, `body` is missing
export type MessageLine = Conforms<HttpMessage, Detail["request"], Exclude<keyof HttpMessage, "headers" | "body">>;

// Limit: no check of units. Seconds are a number too.
type InSeconds = Minimal & { responseTime: number };
export type Seconds = Conforms<Transaction, InSeconds, Exclude<Optional, "responseTime">>;

// Limit: `any` passes everything.
export type Anything = Conforms<Transaction, any>;

// Limit: a `readonly` array is refused as `headers`.
type Headers = { headers: HttpHeader[] };
type Rest = Exclude<keyof HttpMessage, "headers">;
export type MutableHeaders = Conforms<HttpMessage, Headers, Rest>;
// @ts-expect-error `headers` is a mutable array
export type ReadonlyHeaders = Conforms<HttpMessage, { headers: readonly HttpHeader[] }, Rest>;

// Limit: with an index signature, a missing or misnamed optional field passes.
type Open = { [key: string]: unknown };
export type IndexSignature = Conforms<Transaction, Minimal & Open>;
export type IndexSignatureOldName = Conforms<Transaction, Minimal & { statusCode: number } & Open>;
// A required field and the type of a declared one are still checked.
// @ts-expect-error `id` is missing
export type IndexSignatureWithoutId = Conforms<Transaction, Omit<Minimal, "id"> & Open>;
// @ts-expect-error `client` is a string
export type IndexSignatureWrongType = Conforms<Transaction, Minimal & { client: number } & Open>;

// Limit: with a declared type, every field of it counts as given.
declare const misnamed: Minimal & { statusCode: number };
export const annotated = (): Transaction => ({ ...misnamed });
export const cast = () => ({ ...misnamed }) as Transaction;
export interface Extended extends Transaction {
  shard: number;
}
export type Annotated = Conforms<Transaction, ReturnType<typeof annotated>>;
export type Cast = Conforms<Transaction, ReturnType<typeof cast>>;
export type FromExtended = Conforms<Transaction, Extended>;
// `satisfies` keeps the inferred type. The spread alone lets the old name through.
export const satisfied = () => ({ ...misnamed }) satisfies Transaction;
// @ts-expect-error the optional fields are neither there nor listed
export type Satisfied = Conforms<Transaction, ReturnType<typeof satisfied>>;

// Limit: a field typed `any` passes.
export type AnyField = Conforms<Transaction, Minimal & { client: any }, Exclude<Optional, "client">>;

// The type of a nested field is checked.
// @ts-expect-error a header value is a string
export type WrongInside = Conforms<DetailedTransaction, Minimal & { request: { headers: [{ value: 1 }] } }, Optional>;

// A plain `string` of the backend is mapped through a `Record` of them.
export const fromString = (state: string) => {
  const statuses: Record<string, Transaction["status"]> = { ok: "Successful" };
  return { ...misnamed, status: statuses[state] };
};
export type FromString = Conforms<Transaction, ReturnType<typeof fromString>, Exclude<Optional, "status">>;

// Refused: `readonly` arrays.
type NoBaseline = Exclude<Rest, "baselineHeaders">;
type NoBody = Exclude<Rest, "body">;
// @ts-expect-error `baselineHeaders` is a mutable array
export type ReadonlyBaseline = Conforms<HttpMessage, Headers & { baselineHeaders: readonly HttpHeader[] }, NoBaseline>;
// @ts-expect-error `body` takes a mutable array
export type ReadonlyBody = Conforms<HttpMessage, Headers & { body: readonly unknown[] }, NoBody>;

// Refused: `tags` or `body` typed with an interface, which a type alias is not.
interface Env {
  env: string;
}
type EnvAlias = { env: string };
export type AliasTags = Conforms<Transaction, Minimal & { tags: EnvAlias }, Exclude<Optional, "tags">>;
// @ts-expect-error an interface has no index signature
export type InterfaceTags = Conforms<Transaction, Minimal & { tags: Env }, Exclude<Optional, "tags">>;
export type AliasBody = Conforms<HttpMessage, Headers & { body: EnvAlias }, NoBody>;
// @ts-expect-error an interface has no index signature
export type InterfaceBody = Conforms<HttpMessage, Headers & { body: Env }, NoBody>;

// Refused: an `unknown` body, until it is cast.
// @ts-expect-error `unknown` is not a body
export type UnknownBody = Conforms<HttpMessage, Headers & { body: unknown }, NoBody>;
export type CastBody = Conforms<HttpMessage, Headers & { body: HttpMessage["body"] }, NoBody>;

// Refused: a literal that widened to `string` in an inferred return type, or in a table without `as const`.
declare const ok: boolean;
const widenedTable = { ok: "Successful" };
export const widened = () => ({ ...misnamed, status: ok ? "Successful" : "Failed" });
export const constant = () => ({ ...misnamed, status: "Successful" });
export const widenedCache = () => ({ ...misnamed, cacheStatus: ok ? "hit" : "miss" });
export const fromTable = () => ({ ...misnamed, status: widenedTable.ok });
type NoStatus = Exclude<Optional, "status">;
// @ts-expect-error `status` is a `string`
export type Widened = Conforms<Transaction, ReturnType<typeof widened>, NoStatus>;
// @ts-expect-error `status` is a `string`
export type Constant = Conforms<Transaction, ReturnType<typeof constant>, NoStatus>;
// @ts-expect-error `cacheStatus` is a `string`
export type WidenedCache = Conforms<Transaction, ReturnType<typeof widenedCache>, Exclude<Optional, "cacheStatus">>;
// @ts-expect-error `status` is a `string`
export type FromTable = Conforms<Transaction, ReturnType<typeof fromTable>, NoStatus>;

// `as const` on the table or on each literal keeps them, and so does `satisfies` around the object.
const constTable = { ok: "Successful" } as const;
export const asConst = () => ({
  ...misnamed,
  status: constTable.ok,
  cacheStatus: ok ? ("hit" as const) : ("miss" as const),
});
export const satisfiesObject = () => ({ ...misnamed, status: ok ? "Successful" : "Failed" }) satisfies Transaction;
export type AsConst = Conforms<Transaction, ReturnType<typeof asConst>, Exclude<Optional, "status" | "cacheStatus">>;
export type SatisfiesObject = Conforms<Transaction, ReturnType<typeof satisfiesObject>, NoStatus>;
// On a detail mapper, `request` is written in the object: `satisfies` names the type that is checked.
type DetailRest = Exclude<keyof DetailedTransaction, keyof typeof misnamed | "status" | "request">;
export const satisfiesDetail = () =>
  ({ ...misnamed, status: ok ? "Successful" : "Failed", request: { headers: [] } }) satisfies DetailedTransaction;
export type SatisfiesDetail = Conforms<DetailedTransaction, ReturnType<typeof satisfiesDetail>, DetailRest>;
export const satisfiesBase = () =>
  // @ts-expect-error `request` is not a field of `Transaction`
  ({ ...misnamed, status: ok ? "Successful" : "Failed", request: { headers: [] } }) satisfies Transaction;
// `satisfies` does not reach a table declared elsewhere.
// @ts-expect-error `status` is a `string`
export const satisfiesTooLate = () => ({ ...misnamed, status: widenedTable.ok }) satisfies Transaction;

// `satisfies` refuses a field of your own written in the object, not one from a spread.
// @ts-expect-error `shard` is not a field of `Transaction`
export const ownWritten = () => ({ ...misnamed, shard: 1 }) satisfies Transaction;
export const ownSpread = (own: { shard: number }) => ({ ...misnamed, ...own }) satisfies Transaction;

// An old name left by a spread passes for a `Transaction`: only `Conforms` reports it.
declare const old: Minimal & { userAgent: string };
export const spreadOld = () => ({ ...old });
export const listed: Transaction[] = [spreadOld()];
type NoUserAgent = Exclude<Optional, "userAgentOriginal">;
// @ts-expect-error `userAgentOriginal` is neither there nor listed
export type OldName = Conforms<Transaction, ReturnType<typeof spreadOld>, NoUserAgent>;

// The required fields of a message and of a bucket, listed or not.
// @ts-expect-error `headers` is required
export type HeadersListed = Conforms<HttpMessage, { body: string }, keyof HttpMessage>;
type Bucket = { datetime: string; count: number; errors: number; cached: number };
type BucketRest = keyof OverviewTransaction;
export type FullBucket = Conforms<OverviewTransaction, Bucket, BucketRest>;
// @ts-expect-error `datetime` is required
export type NoDatetime = Conforms<OverviewTransaction, Omit<Bucket, "datetime">, BucketRest>;
// @ts-expect-error `count` is required
export type NoCount = Conforms<OverviewTransaction, Omit<Bucket, "count">, BucketRest>;
// @ts-expect-error `errors` is required
export type NoErrors = Conforms<OverviewTransaction, Omit<Bucket, "errors">, BucketRest>;
// @ts-expect-error `cached` is required
export type NoCached = Conforms<OverviewTransaction, Omit<Bucket, "cached">, BucketRest>;

// Under `noUnusedLocals`, the alias has to be exported even when the type conforms.
// @ts-expect-error declared but never used
// biome-ignore lint/correctness/noUnusedVariables: the unread alias is the case
type Unread = Conforms<Transaction, Minimal, Optional>;
