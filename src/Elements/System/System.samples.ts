import type { SystemDependency } from "@msqd/lydia/Models/System";

/** Sample data for the system Elements' stories and tests, kept out of the components. */
const longUrl =
  "postgresql://harp:****@db.internal.example.com:5432/harp?sslmode=require&application_name=harp-proxy-production-eu-west-1";

export const sampleSettings = {
  server: { host: "0.0.0.0", port: 8080, workers: 4 },
  storage: { url: longUrl },
  secret_key: "****",
  features: ["tracing", "metrics", "replay"],
  debug: false,
  timeout: null,
};

export const sampleStorage = {
  backend: "PostgreSQL",
  url: longUrl,
  counts: { transactions: 1284930, messages: 2569860, blobs: 48211, "dead-letter queue": 12 },
};

export const sampleDependencies: SystemDependency[] = [
  { name: "harp-proxy", version: "0.9.2" },
  { name: "asyncpg", version: "0.30.0" },
  { name: "httpx", version: "0.28.1" },
  {
    name: "@scope/a-very-long-package-name-that-keeps-going-and-going-and-going",
    version: "1.0.0-rc.1+build.20261206",
  },
  { name: "pydantic", version: "2.10.4" },
  { name: "orjson", version: "3.10.12" },
  { name: "structlog", version: "24.4.0" },
];

export const narrowFrameWidth = 390;

/** A git-describe version and an unbreakable backend name: the worst cases for a 390 px frame. */
export const longVersion = "0.9.2-1284-g3f9c2ab7d41e5c0b8a6f2d9e7c1b4a3f5d8e6c0b9a7f1e2d3c4b5a6f7e8d9c0b-dirty";
export const longBackend = "PostgreSQL-compatible-distributed-sql-backend-with-a-very-long-name";
