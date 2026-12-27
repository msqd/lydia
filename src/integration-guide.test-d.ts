// toTransaction.ts
import type { Conforms, Transaction } from "@msqd/lydia/Models";

/** A transaction as your API sends it. */
export interface ApiTransaction {
  id: string;
  url: string;
  timestamp: string;
  method: string;
  state: "ok" | "error" | "running";
  status_code: number | null;
  duration_ms: number | null;
}

const statuses = { ok: "Successful", error: "Failed", running: "Pending" } as const satisfies Record<
  ApiTransaction["state"],
  Transaction["status"]
>;

export const toTransaction = ({ method, state, status_code, duration_ms, ...rest }: ApiTransaction) => ({
  ...rest, // id, url and timestamp, which have the same name on both sides
  httpRequestMethod: method,
  status: statuses[state],
  httpResponseStatusCode: status_code,
  responseTime: duration_ms,
});

/** The fields of `Transaction` that your API has nothing for. */
type Absent =
  | "apiName"
  | "cached"
  | "cacheStatus"
  | "client"
  | "networkPeerAddress"
  | "tags"
  | "tpdex"
  | "userAgentOriginal";

export type Checked = Conforms<Transaction, ReturnType<typeof toTransaction>, Absent>;
