# 4. Lydia's own types are the contract of the proxy ecosystem

Date: 2026-12-24. Status: proposed.

Four decisions:

1. **Names.** Lydia keeps its field names. OpenTelemetry gives each its meaning, and names the new ones.
2. **Shape.** The exported types are the base types. Few fields are required, and every optional one accepts `null`.
3. **JSON Schema.** Generated from the types, committed, and compared by a unit test. It checks values, not names.
4. **Conformance.** `Conforms<Transaction, MyTransaction>` checks at compile time the type a consumer hands to Lydia.

No field is renamed. Reading a field that becomes optional or nullable is a breaking change.

## Context

Several consumers type the same proxy concepts, each its own way ([#386](https://github.com/msqd/lydia/issues/386)).
Lydia imposes the names of the common fields, and each consumer adds its own beside them. Changing a name later breaks
every consumer, so the shape is set before the types ship.

The contract is five types: `Transaction`, `DetailedTransaction`, `HttpMessage`, `HttpHeader` and
`OverviewTransaction`. Component props and the system topology are not in it.

## Decision

### 1. Names: Lydia's, with OpenTelemetry as the reference

Today's names stay. The [table at the end](#field-by-field) gives the OpenTelemetry attribute each field takes its
meaning from.

A new common field, for an attribute that is not in that table, takes the **whole** attribute name in camelCase.
`http.request.` and `http.response.` are dropped, since `HttpMessage` already says which side it is. If the result is
already a Lydia field, the name is chosen when the new field is added, the same for the request and the response. One
case today: `http.request.size` and `http.response.size` count the headers, and `size` is already the size of the body.

| Attribute | Field |
| --- | --- |
| `server.address`, `client.address` | `serverAddress`, `clientAddress` |
| `server.port`, `client.port`, `network.peer.port` | `serverPort`, `clientPort`, `networkPeerPort` |
| `network.protocol.name`, `network.protocol.version` | `networkProtocolName`, `networkProtocolVersion` |
| `error.type` | `errorType` |
| `http.request.resend_count` | `resendCount` |

Two meanings to know:

- `url` is `url.full`: it carries no credentials, the consumer removes them. Lydia also accepts a path alone.
- `remoteAddress` is `network.peer.address`, the machine that opened the connection. Behind a load balancer, that is the
  load balancer. The original client would be a new field, `clientAddress`.

Beaten:

- **OpenTelemetry's names as they are.** Most fields are renamed, and many have no name there or lose information.
- **[HAR 1.2](http://www.softwareishard.com/blog/har-12-spec/).** Closest in shape, but its `status` is the response
  code, where Lydia's is the outcome.

### 2. Shape: the exported types, few required fields

- **Required** is what a proxy knows when the request arrives: `id`, `method`, `url`, `timestamp`, the `request` of a
  `DetailedTransaction` and the `headers` of a message. `status`, `client` and `response` become optional.
  `OverviewTransaction` keeps its required counts: the chart adds them up.
- **Every optional field accepts `null`**, read as absent, because generated types write `string | null`. That includes
  `tpdex`, `baselineHeaders`, and the `partial` and `dropped` of [#475](https://github.com/msqd/lydia/issues/475).
- **A consumer adds fields** with `interface MyTransaction extends Transaction { shard: number }`. Pages and client-side
  helpers become generic, so that they give `MyTransaction` back.
- **`status` and `cacheStatus` stay closed lists**, the values Lydia can draw. A consumer maps its own to them.

Beaten:

- **An index signature** (`[key: string]: unknown`). It hides typos: `transaction.statsCode` compiles.
- **Separate `BaseTransaction` types.** Two names for one concept.

### 3. JSON Schema: generated, committed, compared by a unit test

`ts-json-schema-generator`, a dev dependency, reads one file that exports the five types and writes one schema,
published in the package. A unit test generates it again and fails on any difference.

**It does not catch a wrong name.** It has to accept a consumer's own fields, so `status_code: 200` passes as one of
them. It does reject `statusCode: "200"` and a missing `url`. A backend test therefore compares names itself: each
property of Lydia's schema is in the backend's OpenAPI, or on a list of absent ones. That test is for a backend that
writes Lydia's names. One that writes `status_code` is checked after mapping, by decision 4.

Beaten: **generating at build time only**. A change of the contract would not show in a pull request.

### 4. Conformance: checked on the type handed to Lydia

```ts
export type Conforms<
  Base,
  T extends Base & Record<Exclude<keyof Base, keyof T | Absent>, unknown>,
  Absent extends keyof Base = never,
> = T;
```

It fails on a wrong type, and on a common field that is neither there nor listed in `Absent`. It gives `T` back.

The type to check is the one the pages receive. If the type generated from the OpenAPI already has Lydia's names and
values, it is that one. Otherwise it is the result of the consumer's mapping:

```ts
type ApiTransaction = components["schemas"]["Transaction"]; // status: "ok" | "error" | "running"

const outcomes = { ok: "Successful", error: "Failed", running: "Pending" } as const satisfies Record<
  ApiTransaction["status"],
  Transaction["status"]
>;

export const toTransaction = (api: ApiTransaction) => ({
  ...api, // the consumer's own fields, `shard` for one
  status: outcomes[api.status],
  statusCode: api.status_code,
  responseTime: api.response_time,
});

type Absent = "apiName" | "cached" | "cacheStatus" | "client" | "remoteAddress" | "tags" | "tpdex" | "userAgent";
export type MyTransaction = Conforms<Transaction, ReturnType<typeof toTransaction>, Absent>;
```

Without the `statusCode` line, it fails: `Property 'statusCode' is missing`. A status added to the backend fails too, on
`outcomes`. If `status` is a plain `string`, `outcomes` is a `Record<string, Transaction["status"]>`, and a value it
does not know reads as absent. A `body` generated as `unknown` is mapped too: `body: api.body as HttpMessage["body"]`.

Two limits: it checks one type at a time, so `HttpMessage` has its own line, and it does not see a wrong unit (seconds
for milliseconds).

Beaten: **plain assignability** (`T extends Base`). A missing optional field is valid, so a wrong name goes through.

## Consequences

- Code that reads `status`, `client`, `response` or any optional field handles absence and `null`. Code that builds
  these objects does not change.
- Consumers adapt twice: to `statusCode` and `responseTime` in 0.13
  ([#478](https://github.com/msqd/lydia/issues/478)), then to the rest.
  [#550](https://github.com/msqd/lydia/issues/550) and follow-up 1 ship in the same version, so that it is not three
  times.
- A new optional field in Lydia fails each consumer's `Conforms` line on upgrade, until the consumer gives the field or
  lists it as absent. The changelog names it.
- A consumer's own field can meet a common field added later under the same name. If the types differ, it fails to
  compile; if they are the same, nothing warns.

Follow-ups of #386, in order:

| # | Issue | Size | After |
| --- | --- | --- | --- |
| - | [#550](https://github.com/msqd/lydia/issues/550), already filed: `response` optional and nullable, its look chosen first | S (2) | - |
| 1 | The other fields of decision 2, the meanings of decision 1 in the documentation. To choose first: the look of an absent `client`, an empty "Client" field today | S (2) | #550, #475 |
| 2 | `Conforms`, with its type tests | XS (1) | 1 |
| 3 | JSON Schema: root file, script, committed schema, comparison test, package export | S (2) | 1 |
| 4 | Transactions list: generic, columns the consumer adds. With it `useClientSideTransactions` and `filterTransactions`, generic too: they feed the list | M (3) | 1, [#477](https://github.com/msqd/lydia/issues/477) (same list) |
| 5 | Transaction detail: generic, a slot for the consumer's fields | S (2) | 1 |
| 6 | Explorer: generic, takes the list's columns and the detail's slot | S (2) | 4, 5 |
| 7 | Alerts: generic, takes the list's columns | S (2) | 4 |
| 8 | Overview and System: slots for the consumer's sections | S (2) | - |
| 9 | Consumer guide: types, mapping, `Conforms`, and the backend test of decision 3 (names against the OpenAPI, values of a real response against the schema) | S (2) | 2, 3 |

## Field by field

Reference for decision 1, against the [HTTP conventions
1.46.0](https://github.com/open-telemetry/semantic-conventions/blob/v1.46.0/docs/http/http-spans.md) and their
[registry](https://github.com/open-telemetry/semantic-conventions/tree/v1.46.0/docs/registry/attributes).

| Lydia | OpenTelemetry | If its name were imposed |
| --- | --- | --- |
| `method` | `http.request.method` | An unknown method becomes `_OTHER`; Lydia shows the real one |
| `url` | `url.full` | Renamed, and a path alone is refused |
| `statusCode` | `http.response.status_code` | Same word, same absence |
| `status` | none: span status is `Unset`, `Ok` or `Error` | `Pending` and `Abandoned` are lost |
| `id`, `timestamp` | span id, span start time | Renamed |
| `responseTime` | `http.server.request.duration`, a metric in seconds | Renamed, and every value divided by 1000 |
| `client`, `apiName` | `client.service.name`, `server.service.name` (in development) | Renamed to names that can still change |
| `remoteAddress` | `network.peer.address` | Renamed |
| `userAgent` | `user_agent.original` | Renamed |
| `headers` | `http.request.header.<key>`, `http.response.header.<key>`, a list of values per lowercase name | The order and the spelling received are lost |
| `body`, `size` | `http.request.body.content`, `http.request.body.size`, and both under `http.response.` (in development) | A parsed JSON body is refused |
| `ttfb`, `cacheStatus`, `cached`, `tpdex`, `tags`, `baselineHeaders`, `mediaType`, `contentType`, `source` | none | No name to take |
| all of `OverviewTransaction` | none: these are metrics, not records | No name to take |
