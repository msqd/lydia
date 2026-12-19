import "@testing-library/jest-dom/vitest";
import "./vitest.snapshot-ids";

// Polyfill ResizeObserver for HeadlessUI components
global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// Set consistent timezone for all tests to prevent CI failures
process.env.TZ = "UTC";

// An act() warning fails the test that produced it. A test that replaces console.error itself does not see
// the check.
const originalConsoleError = console.error;
let actWarnings: string[] = [];
beforeEach(() => {
  actWarnings = [];
  console.error = (...args: unknown[]) => {
    const message = args[0];
    if (typeof message === "string" && message.includes("not wrapped in act(")) {
      actWarnings.push(message);
    }
    originalConsoleError(...args);
  };
});

afterEach(() => {
  console.error = originalConsoleError;
  if (actWarnings.length > 0) {
    const messages = actWarnings.join("\n");
    actWarnings = [];
    throw new Error(`State update not wrapped in act(...):\n${messages}`);
  }
});
