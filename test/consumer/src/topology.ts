import type {
  NetworkConnection,
  NetworkEndpoint,
  NetworkEntrypoint,
  NetworkProxy,
  NetworkTopology,
  SystemDependency,
} from "@msqd/lydia/Models";

const entrypoint: NetworkEntrypoint = { id: "in", name: "Public", port: 443, path: "/" };
const proxy: NetworkProxy = { id: "proxy", name: "Gateway", implementation: "http" };
const endpoint: NetworkEndpoint = { id: "api", name: "API", url: "https://api.example.com", health: "healthy" };
const connection: NetworkConnection = { from: entrypoint.id, to: proxy.id, type: "entrypoint-proxy" };

export const topology: NetworkTopology = {
  entrypoints: [entrypoint],
  proxies: [proxy],
  endpoints: [endpoint],
  connections: [connection],
};

export const dependency: SystemDependency = { name: "lydia", version: "1.0.0" };
