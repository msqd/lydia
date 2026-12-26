import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { createElement } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stubThemeTokens } from "../../Utilities/Testing";
import { useThemeColor, useThemeColors } from "./useThemeColors";

const tokens = { danger: "--color-danger-200" } as const;

describe("useThemeColors", () => {
  afterEach(() => {
    cleanup();
    document.documentElement.removeAttribute("style");
    document.documentElement.removeAttribute("data-theme");
  });

  const stubToken = (value: string) =>
    vi.spyOn(window, "getComputedStyle").mockReturnValue({
      getPropertyValue: () => value,
    } as unknown as CSSStyleDeclaration);

  it("resolves the colours on the first render, so no fallback is painted", () => {
    stubToken("oklch(100% 0 0)");

    const { result } = renderHook(() => useThemeColors(tokens));

    expect(result.current.danger).toBe("rgb(255, 255, 255)");
  });

  it("keeps the same object while the theme does not change", () => {
    stubToken("oklch(100% 0 0)");

    const { result, rerender } = renderHook(() => useThemeColors(tokens));
    const first = result.current;
    rerender();

    expect(result.current).toBe(first);
  });

  it.each([
    ["an inline style", () => document.documentElement.style.setProperty("--color-danger-200", "oklch(0% 0 0)")],
    ["a theme attribute", () => document.documentElement.setAttribute("data-theme", "dark")],
    ["a stylesheet", () => document.head.appendChild(document.createElement("style"))],
  ])("follows a theme change made through %s", async (_, change) => {
    stubToken("oklch(100% 0 0)");
    const { result } = renderHook(() => useThemeColors(tokens));

    stubToken("oklch(0% 0 0)");
    act(change);

    await waitFor(() => expect(result.current.danger).toBe("rgb(0, 0, 0)"));
  });

  it("follows a stylesheet link", async () => {
    stubToken("oklch(100% 0 0)");
    const { result } = renderHook(() => useThemeColors(tokens));

    stubToken("oklch(0% 0 0)");
    const link = document.createElement("link");
    link.rel = "stylesheet";
    act(() => {
      document.head.appendChild(link);
    });

    await waitFor(() => expect(result.current.danger).toBe("rgb(0, 0, 0)"));
    cleanup();
    link.remove();
  });

  it("follows an edit of a stylesheet's text", async () => {
    const style = document.head.appendChild(document.createElement("style"));
    stubToken("oklch(100% 0 0)");
    const { result } = renderHook(() => useThemeColors(tokens));

    stubToken("oklch(0% 0 0)");
    act(() => {
      style.textContent = ":root { --color-danger-200: black }";
    });

    await waitFor(() => expect(result.current.danger).toBe("rgb(0, 0, 0)"));
    cleanup();
    style.remove();
  });

  it.each([
    ["a meta tag", () => document.head.appendChild(document.createElement("meta"))],
    ["a script", () => document.head.appendChild(document.createElement("script"))],
    ["a title edit", () => (document.head.appendChild(document.createElement("title")).textContent = "x")],
  ])("ignores %s added to the head", async (_, change) => {
    stubToken("oklch(100% 0 0)");
    const { result } = renderHook(() => useThemeColors(tokens));
    const first = result.current;

    stubToken("oklch(0% 0 0)");
    act(() => {
      change();
    });
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(result.current).toBe(first);
    for (const node of document.head.querySelectorAll("meta, script, title")) node.remove();
  });

  it("follows the system colour scheme", async () => {
    const listeners: Array<() => void> = [];
    // jsdom does not implement matchMedia, so there is nothing to spy on.
    vi.stubGlobal(
      "matchMedia",
      () =>
        ({
          addEventListener: (_: string, listener: () => void) => listeners.push(listener),
          removeEventListener: vi.fn(),
        }) as unknown as MediaQueryList,
    );
    stubToken("oklch(100% 0 0)");
    const { result } = renderHook(() => useThemeColors(tokens));

    stubToken("oklch(0% 0 0)");
    act(() => {
      for (const listener of listeners) listener();
    });

    expect(result.current.danger).toBe("rgb(0, 0, 0)");
  });

  it("stops observing once unmounted", () => {
    stubToken("oklch(100% 0 0)");
    const disconnect = vi.spyOn(MutationObserver.prototype, "disconnect");

    renderHook(() => useThemeColors(tokens)).unmount();

    expect(disconnect).toHaveBeenCalled();
  });

  it("observes until the last component unmounts, then reads the theme no more", async () => {
    stubThemeTokens({ "--color-danger-200": "#111111" });
    const disconnect = vi.spyOn(MutationObserver.prototype, "disconnect");
    const first = renderHook(() => useThemeColors(tokens));
    const second = renderHook(() => useThemeColors(tokens));

    first.unmount();
    expect(disconnect).not.toHaveBeenCalled();
    second.unmount();
    // The root element's observer and the head's.
    expect(disconnect).toHaveBeenCalledTimes(2);

    const reads = vi.mocked(window.getComputedStyle).mock.calls.length;
    await act(async () => document.documentElement.setAttribute("data-theme", "dark"));
    expect(window.getComputedStyle).toHaveBeenCalledTimes(reads);
  });
});

/** Lets the theme's observer deliver what changed. */
const themeChange = (change: () => void) => act(async () => change());

describe("useThemeColors, the object it returns", () => {
  const two = { danger: "--color-danger-200", success: "--color-success-200" } as const;
  const root = document.documentElement;
  let theme: Record<string, string>;

  beforeEach(() => {
    theme = { "--color-danger-200": "#111111", "--color-success-200": "#222222" };
    stubThemeTokens(theme);
  });

  afterEach(() => {
    cleanup();
    for (const name of ["style", "class", "data-theme"]) root.removeAttribute(name);
  });

  const writes = [
    ["its style", () => root.style.setProperty("overflow", "hidden")],
    ["its class", () => root.classList.add("dark")],
    ["its theme attribute", () => root.setAttribute("data-theme", "dark")],
  ] as const;

  it.each(writes)("is the same when the root element changes %s and no colour does", async (_, write) => {
    const { result } = renderHook(() => useThemeColors(two));
    const first = result.current;

    await themeChange(write);

    expect(result.current).toBe(first);
  });

  it.each(writes)("is new when a token changes and the root element changes %s", async (_, write) => {
    const { result } = renderHook(() => useThemeColors(two));
    const first = result.current;

    theme["--color-success-200"] = "#333333";
    await themeChange(write);

    expect(result.current).not.toBe(first);
    expect(result.current).toEqual({ danger: "#111111", success: "#333333" });
  });

  it("is the same when a token changed and changed back between two notifications", async () => {
    const { result } = renderHook(() => useThemeColors(two));
    const first = result.current;

    await themeChange(() => {
      theme["--color-danger-200"] = "#333333";
      root.classList.add("dark");
      theme["--color-danger-200"] = "#111111";
      root.classList.remove("dark");
    });

    expect(result.current).toBe(first);
  });

  it("is the same when a token is written another way that resolves to the same colour", async () => {
    theme["--color-danger-200"] = "rgb(255, 255, 255)";
    const { result } = renderHook(() => useThemeColors(two));
    const first = result.current;

    theme["--color-danger-200"] = "oklch(100% 0 0)";
    await themeChange(() => root.classList.add("dark"));

    expect(result.current).toBe(first);
  });

  it("is new when two tokens exchange their colours", async () => {
    const { result } = renderHook(() => useThemeColors(two));

    theme["--color-danger-200"] = "#222222";
    theme["--color-success-200"] = "#111111";
    await themeChange(() => root.classList.add("dark"));

    expect(result.current).toEqual({ danger: "#222222", success: "#111111" });
  });

  it("follows other tokens that resolve to the same colours", () => {
    const others = { errors: "--color-danger-200", cached: "--color-success-200" } as const;
    const { result, rerender } = renderHook(({ wanted }) => useThemeColors<Record<string, string>>(wanted), {
      initialProps: { wanted: two as Record<string, string> },
    });

    rerender({ wanted: others });

    expect(result.current).toEqual({ errors: "#111111", cached: "#222222" });
  });

  it("stays the same while a token is missing, and is new once it is defined or removed", async () => {
    delete theme["--color-success-200"];
    const { result } = renderHook(() => useThemeColors(two));
    const first = result.current;
    await themeChange(() => root.classList.add("a"));
    expect(result.current).toBe(first);

    theme["--color-success-200"] = "#222222";
    await themeChange(() => root.classList.add("b"));
    expect(result.current.success).toBe("#222222");

    delete theme["--color-danger-200"];
    await themeChange(() => root.classList.add("c"));
    expect(result.current).toEqual({ danger: undefined, success: "#222222" });
  });

  it("holds the same colours in components mounted at different times", async () => {
    const early = renderHook(() => useThemeColors(two));

    theme["--color-danger-200"] = "#333333";
    await themeChange(() => root.classList.add("dark"));
    const late = renderHook(() => useThemeColors(two));

    expect(late.result.current).toEqual(early.result.current);
    expect(late.result.current.danger).toBe("#333333");
  });

  it("resolves nothing and observes nothing in a server render, then the colours once hydrated", async () => {
    const observe = vi.spyOn(MutationObserver.prototype, "observe");
    const seen: Array<string | undefined> = [];
    // The colour goes to a canvas, not to the markup: the probe keeps it out of what hydration compares.
    const Probe = () => {
      seen.push(useThemeColors(two).danger);
      return createElement("p");
    };

    // As on a server, which has no document.
    vi.stubGlobal("document", undefined);
    const html = renderToString(createElement(Probe));
    vi.unstubAllGlobals();

    expect(seen).toEqual([undefined]);
    expect(observe).not.toHaveBeenCalled();

    const container = window.document.body.appendChild(window.document.createElement("div"));
    container.innerHTML = html;
    const errors = vi.fn();
    const hydrated = await act(async () =>
      hydrateRoot(container, createElement(Probe), { onRecoverableError: errors }),
    );

    expect(seen.at(-1)).toBe("#111111");
    expect(observe).toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
    act(() => hydrated.unmount());
    container.remove();
  });
});

describe("useThemeColor", () => {
  it("resolves a token", () => {
    stubThemeTokens({ "--color-danger-200": "oklch(100% 0 0)" });

    expect(renderHook(() => useThemeColor("--color-danger-200")).result.current).toBe("rgb(255, 255, 255)");
  });

  it("takes a literal colour as is", () => {
    expect(renderHook(() => useThemeColor("#ff5500")).result.current).toBe("#ff5500");
  });

  it("takes no colour as none", () => {
    expect(renderHook(() => useThemeColor(undefined)).result.current).toBeUndefined();
  });

  it("follows the token when the prop changes", () => {
    stubThemeTokens({ "--a": "#111111", "--b": "#222222" });

    const { result, rerender } = renderHook(({ value }) => useThemeColor(value), { initialProps: { value: "--a" } });
    rerender({ value: "--b" });

    expect(result.current).toBe("#222222");
  });
});
