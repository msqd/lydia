import "@testing-library/jest-dom/vitest";
import { throwOnActWarnings, watchActWarnings } from "./vitest.act-guard";
import "./vitest.snapshot-ids";

// Polyfill ResizeObserver for HeadlessUI components
global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// Set consistent timezone for all tests to prevent CI failures
process.env.TZ = "UTC";

// An act() warning fails the test that produced it, see vitest.act-guard.ts.
beforeEach(watchActWarnings);
afterEach(throwOnActWarnings);
