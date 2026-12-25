# 4. Lydia's own types are the contract of the proxy ecosystem

Date: 2026-12-25. Status: accepted.

Four decisions:

1. **Names.** A field that a stable OpenTelemetry attribute describes exactly takes the name of that attribute. Four
   fields are renamed, once.
2. **Shape.** The exported types are the base types. Few fields are required, and every optional one accepts `null`.
3. **JSON Schema.** Postponed until a backend writes Lydia's names.
4. **Conformance.** `Conforms<Transaction, MyTransaction>` checks at compile time the type a consumer hands to Lydia.

Decisions 1, 2 and 4 ship in one breaking version.

## Context

Several consumers type the same proxy concepts, each its own way ([#386](https://github.com/msqd/lydia/issues/386)).
Lydia imposes the names of the common fields, and each consumer adds its own beside them.

The contract is five types: `Transaction`, `DetailedTransaction`, `HttpMessage`, `HttpHeader` and
`OverviewTransaction`. Component props, filter keys and the system topology are not in it, and keep their names.

## Decision

### 1. Names: the whole stable attribute, in camelCase

| Before | After | Attribute |
| --- | --- | --- |
| `method` | `httpRequestMethod` | `http.request.method` |
| `statusCode` | `httpResponseStatusCode` | `http.response.status_code` |
| `userAgent` | `userAgentOriginal` | `user_agent.original` |
| `remoteAddress` | `networkPeerAddress` | `network.peer.address` |

The old names are not accepted beside the new ones.

**The rule**, for a new common field too: if a stable attribute says exactly what the field holds, unit
and format included, the field takes its whole name in camelCase. `client.address` gives `clientAddress`, `error.type`
gives `errorType`. One exception: a field of `HttpMessage` drops the `http.request.` or `http.response.` prefix, since
that type serves both sides. An attribute that exists on one side only goes on `Transaction`, under its whole name.
Without such an attribute, Lydia chooses the name. The [table at the end](#fields-that-keep-their-name) says why each
other field keeps its own; it still does if its attribute becomes stable later.

Three meanings to know:

- `networkPeerAddress` is the machine that opened the connection to the proxy. Behind a load balancer, that is the load
  balancer. The original client would be a new field, `clientAddress`.
- `url` is absolute or a path alone, so it is not `url.full`. It carries no credentials: the consumer removes them.
- `httpRequestMethod` is the method received, even an unknown one, where OpenTelemetry writes `_OTHER`.

Beaten:

- **The names before this record.** Nothing in them shows which fields follow the standard.
- **Short names** (`method`, `statusCode`). `Transaction` holds both sides, and a short name does not say which one.
- **Every stable name, values included.** `url` would refuse a path, and `responseTime` would turn into seconds, which
  the compiler cannot check.
- **The attributes as keys** (`"http.request.method"`). Every read needs brackets and quotes.

### 2. Shape: the exported types, few required fields

- **Required** is what a proxy knows when the request arrives: `id`, `httpRequestMethod`, `url`, `timestamp`, the
  `request` of a `DetailedTransaction`, the `headers` of a message, and the `name` and `value` of a header. `status`,
  `client` and `response` become optional. `OverviewTransaction` keeps its required counts: the chart adds them up.
- **Every optional field accepts `null`**, read as absent, because generated types write `string | null`. That includes
  the ones 0.13 ships without it: `baselineHeaders`, `partial` and `dropped`.
- **A consumer adds fields** with `interface MyTransaction extends Transaction { shard: number }`. Pages and client-side
  helpers become generic, so that they give `MyTransaction` back.
- **`status` and `cacheStatus` stay closed lists**, the values Lydia can draw. A consumer maps its own to them.

Beaten:

- **An index signature** (`[key: string]: unknown`). It hides typos: `transaction.statsCode` compiles.
- **Separate `BaseTransaction` types.** Two names for one concept.

### 3. JSON Schema: postponed

It only helps a backend whose API writes Lydia's names: any other is checked after mapping, by decision 4. The first
backend that writes them reopens this decision.

The schema would then be generated from the types, committed, and compared by a unit test. It accepts a consumer's own
fields, so it cannot catch a wrong name: the backend's test has to compare the names itself.

### 4. Conformance: checked on the type handed to Lydia

```ts
export type Conforms<
  Base,
  T extends Base & Record<Exclude<keyof Base, keyof T | Absent>, unknown>,
  Absent extends keyof Base = never,
> = T;
```

It fails on a wrong type, and on a common field that is neither there nor listed in `Absent`.

The type to check is the one the pages receive: the type generated from the OpenAPI document if it already has Lydia's
names and values, otherwise the result of the consumer's mapping. For a backend with its own names:

```ts
type ApiTransaction = components["schemas"]["Transaction"]; // status: "ok" | "error" | "running"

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

type Absent = "apiName" | "cached" | "cacheStatus" | "client" | "networkPeerAddress" | "tags" | "tpdex" | "userAgentOriginal";
export type MyTransaction = Conforms<Transaction, ReturnType<typeof toTransaction>, Absent>;
```

Without the `httpResponseStatusCode` line, or with the old name on it, it fails:
`Property 'httpResponseStatusCode' is missing`. A status added to the backend fails too, on `outcomes`. If the backend's
`status` is a plain `string`, declare `outcomes` as a `Record<string, Transaction["status"]>`: a value it does not know
reads as absent. A `body` generated as `unknown` is mapped too: `body: api.body as HttpMessage["body"]`.

Two limits: it checks one type at a time, so `HttpMessage` has its own line, and it does not see a wrong unit (seconds
for milliseconds).

Beaten: **plain assignability** (`T extends Base`). A missing optional field is valid, so a wrong name goes through.

## Consequences

- The breaking version also holds [#550](https://github.com/msqd/lydia/issues/550), and its changelog gives the table
  of decision 1.
- Code that builds a transaction renames its fields. The compiler reports a missing `httpRequestMethod`, but can miss an
  optional field left under its old name: `Conforms` catches it.
- Code that reads `status`, `client`, `response` or any optional field handles absence and `null`.
- 0.13 renames nothing: it makes `statusCode` and `responseTime` optional and nullable, and adds `"Abandoned"` to
  `status` ([#478](https://github.com/msqd/lydia/issues/478)).
- A new optional field in Lydia fails each consumer's `Conforms` line on upgrade, until the consumer gives the field or
  lists it as absent. The changelog names it.
- A consumer's own field can meet a common field added later under the same name. If the types differ, it fails to
  compile; if they are the same, nothing warns.

Follow-ups of #386, in order; #550 and 1 to 3 are the breaking version:

| # | Issue | Size | After |
| --- | --- | --- | --- |
| - | [#550](https://github.com/msqd/lydia/issues/550), already filed: `response` optional and nullable, its look chosen first | S (2) | - |
| 1 | The other fields of decision 2. To choose first: the look of an absent `client`, an empty "Client" field today | S (2) | #550 |
| 2 | The renaming, in code, samples, stories and docs, with the meanings of decision 1. `TransactionsDetailPage.samples.ts` gives `remoteAddress` as the original client (`X-Forwarded-For`): to correct. To choose first: whether the label "Remote Address" stays | S (2) | 1 |
| 3 | `Conforms`, with its type tests | XS (1) | 2 |
| 4 | Transactions list: generic, columns the consumer adds. With it `useClientSideTransactions` and `filterTransactions`, generic too: they feed the list | M (3) | 2 |
| 5 | Transaction detail: generic, a slot for the consumer's fields | S (2) | 2 |
| 6 | Explorer: generic, takes the list's columns and the detail's slot | S (2) | 4, 5 |
| 7 | Alerts: generic, takes the list's columns | S (2) | 4 |
| 8 | Overview and System: slots for the consumer's sections | S (2) | - |
| 9 | Consumer guide: types, mapping, `Conforms` | S (2) | 3 |

## Fields that keep their name

Against the [semantic conventions
1.46.0](https://github.com/open-telemetry/semantic-conventions/tree/v1.46.0/docs/registry/attributes).

| Field | Nearest in OpenTelemetry | Why it stays |
| --- | --- | --- |
| `url` | `url.full`; `url.original` | The first is absolute only; the second is in development |
| `responseTime` | `http.server.request.duration` | A metric, in seconds; Lydia's is in milliseconds |
| `headers` | `http.request.header.<key>`, `http.response.header.<key>` | One list per lowercase name: the order and the spelling received are lost |
| `client`, `apiName` | `client.service.name`, `server.service.name` | In development |
| `body`, `size` | `http.request.body.content`, `http.request.body.size`, and the same under `http.response.` | In development |
| `status` | The status of a span: `Unset`, `Ok`, `Error` | No `Pending` nor `Abandoned` |
| All the others | None in these conventions | No name to take |
