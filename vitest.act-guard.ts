import { format } from "node:util";

// The act() warnings that fail a test: an update outside act(), then three misuses of act() itself. React prints
// "without await" and "suspended" once per test file between them: a second one of either in a file is not caught.
const ACT_WARNINGS = [
  "not wrapped in act(",
  "You called act(async () => ...) without await",
  "A component suspended inside an `act` scope",
  "You seem to have overlapping act() calls",
];

const originalConsoleError = console.error;
let caught: string[] = [];

/**
 * Collects the act() warnings until `throwOnActWarnings`. A test that replaces console.error itself does not see
 * the check. Assigned rather than spied on: a `vi.restoreAllMocks()` inside a test would remove a spy.
 */
export function watchActWarnings(): void {
  caught = [];
  console.error = (...args: unknown[]) => {
    const [message] = args;
    if (typeof message === "string" && ACT_WARNINGS.some((warning) => message.includes(warning))) {
      caught.push(format(...args));
    } else {
      originalConsoleError(...args);
    }
  };
}

/** Restores console.error and throws the warnings collected since `watchActWarnings`, if any. */
export function throwOnActWarnings(): void {
  console.error = originalConsoleError;
  const warnings = caught;
  caught = [];
  if (warnings.length > 0) {
    throw new Error(`React act(...) warnings:\n${warnings.join("\n")}`);
  }
}
