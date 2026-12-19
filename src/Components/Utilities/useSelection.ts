import { useEffect, useRef, useState } from "react";

// The library build keeps `process.env.NODE_ENV` as written: the consumer's bundler replaces it, or Node reads it.
declare const process: { env: { NODE_ENV?: string } };

/** As React decides it: anything but a production build, and false where `process` is not defined at all. */
export function isDevelopment(): boolean {
  try {
    return process.env.NODE_ENV !== "production";
  } catch {
    return false;
  }
}

/**
 * A selection a page either owns or leaves to its caller, decided once, at the first render: controlled
 * when `value` is not `undefined` then, uncontrolled otherwise, as React does for inputs. The mode never
 * changes: a controlled selection reads `undefined` as `null`, an uncontrolled one ignores later values
 * (and says so once, in development).
 */
export function useSelection<T>(value: T | null | undefined, propName: string): [T | null, (next: T | null) => void] {
  const [controlled] = useState(value !== undefined);
  const [own, setOwn] = useState<T | null>(null);
  const warned = useRef(false);

  const ignored = !controlled && value !== undefined;
  useEffect(() => {
    if (ignored && !warned.current && isDevelopment()) {
      warned.current = true;
      console.error(
        `\`${propName}\` was undefined at the first render and is now defined: the page stays uncontrolled and ignores it. ` +
          "Give it a value from the first render to control it for good.",
      );
    }
  }, [ignored, propName]);

  return [controlled ? (value ?? null) : own, setOwn];
}
