# 4. Lydia's own types are the contract of the proxy ecosystem

Date: 2026-12-24. Status: proposed.

Lydia's exported types are the base types. They keep today's camelCase names, with OpenTelemetry giving each field its
meaning, and naming any new field it covers. The JSON Schema is generated from them and committed. A consumer checks its
own type in one line, `Conforms<Transaction, MyTransaction>`. No field is renamed; some required fields become optional.

## Context

Several consumers type the same proxy concepts, each its own way ([#386](https://github.com/msqd/lydia/issues/386)).
Lydia imposes the names of the common fields, and each consumer keeps its own fields beside them. Changing a name later
breaks every consumer, so the shape is set before the types ship.

The contract is `Transaction`, `DetailedTransaction`, `HttpMessage`, `HttpHeader` and `OverviewTransaction`. Props such
as `sampledAt` ([#483](https://github.com/msqd/lydia/issues/483)) and the system topology are not in it.

## Decision

### 1. Names: Lydia's, with OpenTelemetry as the reference

Today's names stay. The meaning of a field is the one of its OpenTelemetry attribute, where the table gives one. A new
common field takes the last part of the attribute's name in camelCase (`http.request.resend_count` gives `resendCount`),
if OpenTelemetry has one. A backend that writes `status_code` converts it at its own edge.

Weighed against the [HTTP conventions
1.46.0](https://github.com/open-telemetry/semantic-conventions/blob/v1.46.0/docs/http/http-spans.md) and their
[registry](https://github.com/open-telemetry/semantic-conventions/tree/v1.46.0/docs/registry/attributes):

| Lydia | OpenTelemetry | If the OpenTelemetry name were imposed |
| --- | --- | --- |
| `method` | `http.request.method` | An unknown method becomes `_OTHER`, the real one moves to `method_original`. Lydia shows the real one |
| `url` | `url.full`; `url.original` as received (in development) | Renamed; `url.full` should be absolute, Lydia also takes a path |
| `statusCode` | `http.response.status_code`, set only if a response came | Same word, same absence ([#478](https://github.com/msqd/lydia/issues/478)) |
| `status` | none: span status is `Unset`, `Ok` or `Error` | `Pending` and `Abandoned` are lost |
| `id`, `timestamp` | span id, span start time | Renamed, same information |
| `responseTime` | `http.server.request.duration`, a metric in seconds | Renamed, and every value divided by 1000 |
| `ttfb` ([#482](https://github.com/msqd/lydia/issues/482)) | none for HTTP | No name to take |
| `client` | `client.service.name` (in development) | Renamed to a name that can still change |
| `remoteAddress` | `client.address` | Renamed, same information |
| `userAgent` | `user_agent.original` | Same word |
| `apiName` | `server.service.name` (in development) | Renamed to a name that can still change |
| `cacheStatus`, `cached`, `tpdex`, `tags` | none | No name to take |
| `headers` | `http.request.header.<key>`, a list of values per lowercase name | The order between names and the spelling received are lost |
| `baselineHeaders` ([#481](https://github.com/msqd/lydia/issues/481)) | none | No name to take |
| `body`, `size` | `http.request.body.content`, `.size` (in development) | A parsed JSON body is forbidden; Lydia takes one |
| `mediaType`, `contentType`, `source` | none, only the `content-type` header | No name to take |
| `datetime`, `count`, `errors`, `cached`, `partial`, `dropped` (buckets, [#475](https://github.com/msqd/lydia/issues/475)) | none: metrics, not records | No name to take |

Beaten:

- **OpenTelemetry's names as they are.** Every consumer renames most fields, and eight rows above have no name or lose
  information.
- **[HAR 1.2](http://www.softwareishard.com/blog/har-12-spec/).** Closest in shape (ordered name and value headers,
  times in milliseconds), but its `status` is the response code, where Lydia's is the outcome, and an unknown size is
  `-1`.

### 2. Shape: the exported interface itself, few required fields

- **Required** is what a proxy knows when the request arrives: `id`, `method`, `url`, `timestamp`; `request` on a
  `DetailedTransaction`; `headers` on a message. `status`, `client` and `response` become optional.
  `OverviewTransaction` keeps its required counts: the chart adds them up.
- **Every optional field also accepts `null`**, read as absent. Generated types write `string | null`, which today's
  `apiName?: string` refuses.
- **A consumer extends** with `interface MyTransaction extends Transaction { shard: number }`. Pages become generic
  (`T extends Transaction`), so callbacks give the consumer its own type back: today `onTransactionSelect` refuses a
  handler that takes `MyTransaction`.
- `status` and `cacheStatus` stay closed lists, the ones Lydia can draw. A consumer maps its own values to them.

Beaten:

- **An index signature** (`[key: string]: unknown`). It hides typos: `transaction.statsCode` compiles. It also refuses a
  consumer's plain `interface` ("Index signature for type 'string' is missing").
- **Separate `BaseTransaction` types.** Two names for one concept, and pages would still have to choose one.

### 3. JSON Schema: generated, committed, compared by a unit test

`ts-json-schema-generator` 2.10.0, a dev dependency, writes one draft-07 file. It is committed and published in the
package. A unit test generates it again and compares. The spike ran that comparison as a script on the real
`DetailedTransaction`, in about 3 seconds. It passes; with `statusCode` made nullable in the TypeScript only, it fails:

```diff
           statusCode: {
+           type: [ 'number', 'null' ]
-           type: 'number'
```

Found by running it:

- `additionalProperties: true` is required in its options. By default the schema is closed, and refuses a consumer's own
  field.
- It reads `tsconfig.app.json`. It fails on `tsconfig.build.json` (`emitDeclarationOnly` without `declaration`).
- `@format date-time` works. `@asType integer` on `number | null` silently drops the `null`: do not use it on a nullable
  field.
- It brings its own TypeScript 6; the repository's TypeScript 7 is not involved. Version 3.0.0 needs TypeScript 7.1 and
  is refused by `minimumReleaseAge` until 2026-12-26: nothing here needs it.

Beaten: **generating at build time only**. It cannot drift, but a change of the contract would not show in the diff of a
pull request.

### 4. Conformance: a type that takes the names seriously

```ts
export type Conforms<
  Base,
  T extends Base & Record<Exclude<keyof Base, keyof T | Absent>, unknown>,
  Absent extends keyof Base = never,
> = T;
```

It gives `T` back, so the check is the line that names the type. `Absent` lists the common fields the backend does not
have. On types generated by `openapi-typescript` 7.13.0, with a base cut to three optional fields (`statusCode`,
`responseTime`, `apiName`):

```ts
export type A = Conforms<Transaction, Api["Transaction"]>; // compiles, with its own `shard`
export type B = Conforms<Transaction, Api["SnakeTransaction"], "responseTime" | "apiName">;
// error TS2344: Property 'statusCode' is missing in type '{ …; status_code?: number | null | undefined; … }'
```

A wrong type (`statusCode: string`) fails too. Same results with TypeScript 5.9.3, 6.0.3 and 7.0.2. It checks one level
of names: a consumer writes one line per type, `HttpMessage` included.

Beaten: **plain assignability** (`T extends Base`). It accepts the `status_code` type above, since a missing optional
field is valid: the wrong name, which the contract exists to catch, goes through.

## Consequences

- Breaking for code that reads `status`, `client`, `response` or any optional field: it handles absence and `null`. Code
  that builds these objects does not change.
- A new optional field in Lydia fails each consumer's `Conforms` line on upgrade, until the consumer gives the field or
  lists it as absent. The changelog names it.
- A consumer's own field can meet a common field added later under the same name. If the types differ, its `extends` or
  `Conforms` line fails.
- The legacy `cached` and the deprecated `contentType` stay in the contract until they are removed: a consumer without
  them lists them as absent.

Follow-ups of #386, in order:

| # | Issue | Size | After |
| --- | --- | --- | --- |
| 1 | Base types: required and nullable fields, views that handle absence, the Transaction page of the Storybook | M (3) | - |
| 2 | `Conforms`, with its type tests | XS (1) | 1 |
| 3 | JSON Schema: script, committed file, comparison test, package export | S (2) | 1 |
| 4 | Transactions list: generic, columns the consumer adds | M (3) | 1 |
| 5 | Transaction detail: generic, a slot for the consumer's fields | S (2) | 1 |
| 6 | Explorer: generic, takes the list's columns | S (2) | 4 |
| 7 | Alerts: generic, takes the list's columns | S (2) | 4 |
| 8 | Overview and System: slots for the consumer's sections | S (2) | - |
| 9 | Consumer guide: types, `Conforms`, a backend test of its OpenAPI against the JSON Schema | S (2) | 2, 3 |
