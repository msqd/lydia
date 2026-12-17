import type { CircuitBreakerState, HealthStatus } from "./types";

export interface NetworkEntrypoint {
  id: string;
  name: string;
  port: number;
  path: string;
}

export interface NetworkProxy {
  id: string;
  name: string;
  implementation: string;
}

export interface NetworkEndpoint {
  id: string;
  name: string;
  url: string;
  health: HealthStatus;
}

export type NetworkConnection =
  | { from: string; to: string; type: "entrypoint-proxy" }
  | {
      from: string;
      to: string;
      type: "proxy-endpoint";
      circuitBreaker: { status: CircuitBreakerState; failureRate: number };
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
