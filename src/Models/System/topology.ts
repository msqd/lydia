import type { CircuitBreakerState, HealthStatus } from "./types";

export type NetworkEntrypoint = {
  id: string;
  name: string;
  port: number;
  path: string;
};

export type NetworkProxy = {
  id: string;
  name: string;
  implementation: string;
};

export type NetworkEndpoint = {
  id: string;
  name: string;
  url: string;
  health: HealthStatus;
};

export type NetworkConnection =
  | { from: string; to: string; type: "entrypoint-proxy" }
  | {
      from: string;
      to: string;
      type: "proxy-endpoint";
      circuitBreaker: { status: CircuitBreakerState; failureRate?: number | null };
    };

/** Network topology: the nodes and connections rendered by the map. */
export interface NetworkTopology {
  entrypoints: NetworkEntrypoint[];
  proxies: NetworkProxy[];
  endpoints: NetworkEndpoint[];
  connections: NetworkConnection[];
}

export interface SystemDependency {
  name: string;
  version: string;
}
