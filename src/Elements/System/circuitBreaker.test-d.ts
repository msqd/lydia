import type { NetworkConnection } from "@msqd/lydia/Models/System";
import type { CircuitBreakerStatusProps } from "./CircuitBreakerStatus";
import type { NetworkEdgesProps } from "./NetworkEdges";

/** A circuit breaker's failure rate may be left out or `null`, wherever one is described; code that reads it must say so. */
type Breaker = CircuitBreakerStatusProps["circuitBreaker"];
type EdgeBreaker = NonNullable<NetworkEdgesProps["connections"][number]["circuitBreaker"]>;
type ModelBreaker = Extract<NetworkConnection, { type: "proxy-endpoint" }>["circuitBreaker"];

({ status: "closed" }) satisfies Breaker & EdgeBreaker & ModelBreaker;
({ status: "closed", failureRate: null }) satisfies Breaker & EdgeBreaker & ModelBreaker;
({ status: "closed", failureRate: 0 }) satisfies Breaker & EdgeBreaker & ModelBreaker;

declare const breaker: Breaker;
declare const edgeBreaker: EdgeBreaker;
declare const modelBreaker: ModelBreaker;

// @ts-expect-error the rate may be missing
breaker.failureRate satisfies number;
// @ts-expect-error the rate may be missing
edgeBreaker.failureRate satisfies number;
// @ts-expect-error the rate may be missing
modelBreaker.failureRate satisfies number;

// @ts-expect-error a text is not a rate
({ status: "closed", failureRate: "12.5" }) satisfies Breaker;
