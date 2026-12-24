import { onTestFinished } from "vitest";

/**
 * Stubs, for the running test, a `navigator` member jsdom does not define, which `vi.spyOn` therefore refuses.
 * Call it from a test or a `beforeEach`.
 */
export function stubNavigator(name: "clipboard" | "sendBeacon", value: unknown) {
  const original = Object.getOwnPropertyDescriptor(navigator, name);
  Object.defineProperty(navigator, name, { value, configurable: true });
  onTestFinished(() => {
    if (original) Object.defineProperty(navigator, name, original);
    else Reflect.deleteProperty(navigator, name);
  });
}
