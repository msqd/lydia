import { expect } from "storybook/test";
import type { SystemDependency } from "./SystemDependencies";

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

/** Play-function check for the narrow-frame stories: the frame (the story's first element) must not overflow. */
export function expectNoSidewaysScroll(canvasElement: HTMLElement) {
  const frame = canvasElement.firstElementChild as HTMLElement;
  expect(frame.scrollWidth).toBeLessThanOrEqual(frame.clientWidth);
}
