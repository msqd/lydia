import type { CircuitBreakerState, HealthStatus, NetworkTopology } from "@msqd/lydia/Models/System";

/**
 * Sample network topology for stories, tests and the demo app. Presentation components take
 * their data as props; this fixture is the mock a consumer would otherwise fetch, kept out of
 * the component. Excluded from the build and the published exports.
 */
export const sampleTopology: NetworkTopology = {
  entrypoints: [
    { id: "ep-payments", name: "payments", port: 8080, path: "/api/payments" },
    { id: "ep-users", name: "users", port: 8080, path: "/api/users" },
    { id: "ep-orders", name: "orders", port: 8080, path: "/api/orders" },
    { id: "ep-admin", name: "admin", port: 9000, path: "/admin" },
  ],
  proxies: [
    { id: "proxy-api", name: "API Gateway", implementation: "harp" },
    { id: "proxy-admin", name: "Admin Proxy", implementation: "envoy" },
  ],
  endpoints: [
    { id: "svc-payments", name: "Payment Service", url: "payments-svc:8080", health: "healthy" as HealthStatus },
    { id: "svc-users", name: "User Service", url: "users-svc:8080", health: "healthy" as HealthStatus },
    { id: "svc-orders", name: "Order Service", url: "orders-svc:8080", health: "degraded" as HealthStatus },
    { id: "svc-admin", name: "Admin Service", url: "admin-svc:9000", health: "healthy" as HealthStatus },
  ],
  connections: [
    // Entrypoints to Proxies
    { from: "ep-payments", to: "proxy-api", type: "entrypoint-proxy" },
    { from: "ep-users", to: "proxy-api", type: "entrypoint-proxy" },
    { from: "ep-orders", to: "proxy-api", type: "entrypoint-proxy" },
    { from: "ep-admin", to: "proxy-admin", type: "entrypoint-proxy" },
    // Proxies to Endpoints (with circuit breakers)
    {
      from: "proxy-api",
      to: "svc-payments",
      type: "proxy-endpoint",
      circuitBreaker: { status: "closed" as CircuitBreakerState, failureRate: 1.2 },
    },
    {
      from: "proxy-api",
      to: "svc-users",
      type: "proxy-endpoint",
      circuitBreaker: { status: "closed" as CircuitBreakerState, failureRate: 0.8 },
    },
    {
      from: "proxy-api",
      to: "svc-orders",
      type: "proxy-endpoint",
      circuitBreaker: { status: "open" as CircuitBreakerState, failureRate: 15.3 },
    },
    {
      from: "proxy-admin",
      to: "svc-admin",
      type: "proxy-endpoint",
      circuitBreaker: { status: "closed" as CircuitBreakerState, failureRate: 2.1 },
    },
  ],
};

/** Proxies `p-1`… and endpoints `s-1`…, each proxy fed by its own entrypoint, joined by the given `[proxy, endpoint]` pairs. */
export function buildTopology(proxies: number, endpoints: number, links: Array<[number, number]>): NetworkTopology {
  const numbers = (count: number) => Array.from({ length: count }, (_, index) => index + 1);
  return {
    entrypoints: numbers(proxies).map((n) => ({ id: `e-${n}`, name: `entry-${n}`, port: 8080, path: `/api/${n}` })),
    proxies: numbers(proxies).map((n) => ({ id: `p-${n}`, name: `Proxy ${n}`, implementation: "harp" })),
    endpoints: numbers(endpoints).map((n) => ({
      id: `s-${n}`,
      name: `Service ${n}`,
      url: `service-${n}:8080`,
      health: "healthy",
    })),
    connections: [
      ...numbers(proxies).map((n) => ({ from: `e-${n}`, to: `p-${n}`, type: "entrypoint-proxy" as const })),
      ...links.map(([proxy, endpoint]) => ({
        from: `p-${proxy}`,
        to: `s-${endpoint}`,
        type: "proxy-endpoint" as const,
        circuitBreaker: { status: "closed" as const, failureRate: proxy + endpoint / 10 },
      })),
    ],
  };
}

/** Every proxy of `count` linked to every endpoint of `count`. */
export const meshTopology = (count: number) =>
  buildTopology(
    count,
    count,
    Array.from({ length: count * count }, (_, i) => [Math.floor(i / count) + 1, (i % count) + 1]),
  );

/** Service 1 on proxies 1 and 3, Service 2 on proxy 2: the edges cross. */
export const crossingTopology = buildTopology(3, 2, [
  [1, 1],
  [2, 2],
  [3, 1],
]);

/** Two proxies fed by the same entrypoint. */
export const sharedEntrypointTopology: NetworkTopology = {
  ...buildTopology(2, 2, [
    [1, 1],
    [2, 2],
  ]),
  connections: [
    { from: "e-1", to: "p-1", type: "entrypoint-proxy" },
    { from: "e-1", to: "p-2", type: "entrypoint-proxy" },
    { from: "p-1", to: "s-1", type: "proxy-endpoint", circuitBreaker: { status: "closed", failureRate: 1.1 } },
    { from: "p-2", to: "s-2", type: "proxy-endpoint", circuitBreaker: { status: "closed", failureRate: 2.2 } },
  ],
};

/** A proxy with three endpoints beside one with a single endpoint. */
export const unevenTopology = buildTopology(2, 4, [
  [1, 1],
  [1, 2],
  [1, 3],
  [2, 4],
]);

/** A topology where no two nodes and no two pickers overlap: its positions are the plain averages. */
export const clearTopology: NetworkTopology = {
  entrypoints: ["a", "b", "c", "d"].map((id) => ({ id, name: `entry-${id}`, port: 8080, path: `/${id}` })),
  proxies: [
    { id: "p-1", name: "Proxy 1", implementation: "harp" },
    { id: "p-2", name: "Proxy 2", implementation: "harp" },
  ],
  endpoints: [
    { id: "s-1", name: "Service 1", url: "service-1:8080", health: "healthy" },
    { id: "s-2", name: "Service 2", url: "service-2:8080", health: "healthy" },
    { id: "s-3", name: "Service 3", url: "service-3:8080", health: "healthy" },
  ],
  connections: [
    { from: "a", to: "p-1", type: "entrypoint-proxy" },
    { from: "b", to: "p-1", type: "entrypoint-proxy" },
    { from: "d", to: "p-2", type: "entrypoint-proxy" },
    { from: "p-1", to: "s-1", type: "proxy-endpoint", circuitBreaker: { status: "closed", failureRate: 1 } },
    { from: "p-2", to: "s-2", type: "proxy-endpoint", circuitBreaker: { status: "closed", failureRate: 2 } },
  ],
};
