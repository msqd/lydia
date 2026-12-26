/**
 * Checks at compile time a type handed to Lydia:
 * `export type Checked = Conforms<Transaction, ReturnType<typeof toTransaction>, "client">;`.
 *
 * It fails on a wrong type, and on a field of `Base` that is neither in `T` nor listed in `Absent`. When it compiles,
 * it is `T`. Check the type the pages receive: the one generated from your API if it already has Lydia's names and
 * values, otherwise the inferred result of your mapping: annotated with a type that extends `Base`, it can forget an
 * optional field and still pass.
 *
 * Limits: it checks one type at a time, so `HttpMessage` has its own line; it does not see a wrong unit (seconds for
 * milliseconds); `any` passes; a `readonly` array is refused as `headers`; with an index signature (`[key: string]`), a
 * missing or misnamed optional field passes.
 */
export type Conforms<
  Base,
  T extends Base & Record<Exclude<keyof Base, keyof T | Absent>, unknown>,
  Absent extends keyof Base = never,
> = T;
