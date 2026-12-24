import { act, cleanup, render, screen } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SystemStorage, type SystemStorageProps } from "./SystemStorage";

const pinned = vi.hoisted(() => ({ locale: "en-US" }));

// The assertions read formatted text: pin its locale, whatever the machine's.
vi.mock("@msqd/lydia/Models/Formatting", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@msqd/lydia/Models/Formatting")>();
  return {
    ...actual,
    formatDateTime: (value: Date | string | number, _locale?: string, options?: Intl.DateTimeFormatOptions) =>
      actual.formatDateTime(value, pinned.locale, options),
  };
});

/** Noon on 24 December 2026, in the viewer's time zone. */
const noon = () => new Date(2026, 11, 24, 12, 0, 0);
const ago = (ms: number) => new Date(noon().getTime() - ms).toISOString();

const second = 1000;
const minute = 60 * second;
const day = 24 * 60 * minute;

const props = { backend: "PostgreSQL", url: "postgresql://db/harp", counts: { transactions: 12, blobs: 0 } };

const view = (extra: Partial<SystemStorageProps> = {}) => <SystemStorage {...props} {...extra} />;

const times = (container: HTMLElement) => [...container.querySelectorAll("time")];
const shown = (container: HTMLElement) =>
  times(container).map((time) => time.firstElementChild?.nextSibling?.textContent);
const card = (name: string) => screen.getByRole("heading", { name }).parentElement?.parentElement as HTMLElement;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(noon());
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  pinned.locale = "en-US";
});

describe("SystemStorage sampledAt", () => {
  it("shows the age beside the title, with the exact time on hover and for a screen reader", () => {
    const { container } = render(view({ sampledAt: { transactions: ago(7 * minute) } }));

    const [time, ...others] = times(container);
    expect(others).toEqual([]);
    expect(shown(container)).toEqual(["7 minutes ago"]);
    expect(time).toHaveAttribute("title", "Dec 24, 2026, 11:53:00 AM");
    expect(time).toHaveAttribute("datetime", ago(7 * minute));
    expect(time?.querySelector(".sr-only")).toHaveTextContent(", Dec 24, 2026, 11:53:00 AM");
    expect(time?.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(card("transactions")).toContainElement(time as HTMLElement);
  });

  it("shows the same time on every card", () => {
    const at = ago(7 * minute);
    const { container } = render(view({ sampledAt: { transactions: at, blobs: at } }));

    expect(shown(container)).toEqual(["7 minutes ago", "7 minutes ago"]);
  });

  it.each([
    [3 * day, "3 days ago"],
    [90 * day, "3 months ago"],
    [800 * day, "about 2 years ago"],
  ])("dates an old sample (%s ms) as %s", (age, text) => {
    const { container } = render(view({ sampledAt: { transactions: ago(age) } }));

    expect(shown(container)).toEqual([text]);
  });

  it("keeps the age right while open, with one timer for the whole view", () => {
    const at = ago(0);
    const { container } = render(view({ sampledAt: { transactions: at, blobs: at } }));
    expect(vi.getTimerCount()).toBe(1);
    expect(shown(container)).toEqual(["less than a minute ago", "less than a minute ago"]);

    act(() => vi.advanceTimersByTime(minute));
    expect(shown(container)).toEqual(["1 minute ago", "1 minute ago"]);

    act(() => vi.advanceTimersByTime(6 * minute));
    expect(shown(container)).toEqual(["7 minutes ago", "7 minutes ago"]);
  });

  it("keeps a hidden view's age right, and clears the timer on unmount", () => {
    const { container, unmount } = render(<div hidden>{view({ sampledAt: { transactions: ago(0) } })}</div>);

    act(() => vi.advanceTimersByTime(5 * minute));
    expect(shown(container)).toEqual(["5 minutes ago"]);

    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("runs one timer per view, each cleared on its own", () => {
    const first = render(view({ sampledAt: { transactions: ago(0) } }));
    const other = render(view({ sampledAt: { transactions: ago(3 * minute) } }));
    expect(vi.getTimerCount()).toBe(2);

    first.unmount();
    act(() => vi.advanceTimersByTime(2 * minute));

    expect(vi.getTimerCount()).toBe(1);
    expect(shown(other.container)).toEqual(["5 minutes ago"]);
  });

  it("starts and stops the timer as the times come and go", () => {
    const { rerender } = render(view());
    expect(vi.getTimerCount()).toBe(0);

    rerender(view({ sampledAt: { transactions: ago(0) } }));
    expect(vi.getTimerCount()).toBe(1);

    rerender(view({ sampledAt: {} }));
    expect(vi.getTimerCount()).toBe(0);
  });

  it("measures a newly passed time against the clock, not the last tick", () => {
    const { container, rerender } = render(view({ sampledAt: { transactions: ago(0) } }));

    // A throttled timer has not fired, though time has passed.
    vi.setSystemTime(noon().getTime() + 5 * minute);
    rerender(view({ sampledAt: { transactions: ago(-4 * minute) } }));

    expect(shown(container)).toEqual(["1 minute ago"]);
  });

  describe("a zero count", () => {
    it("reads as none recorded as of the time, today", () => {
      render(view({ sampledAt: { blobs: ago(40 * minute) } }));

      expect(card("blobs")).toHaveTextContent("None recorded as of 11:20 AM");
      expect(card("blobs")).not.toHaveTextContent(/\b0\b/);
    });

    it("adds the date when the time is not today", () => {
      render(view({ sampledAt: { blobs: ago(day) } }));

      expect(card("blobs")).toHaveTextContent("None recorded as of Dec 23, 2026, 12:00 PM");
    });

    it("adds the date once midnight passes while open", () => {
      vi.setSystemTime(new Date(2026, 11, 24, 23, 59, 30));
      render(view({ sampledAt: { blobs: new Date(2026, 11, 24, 23, 50).toISOString() } }));
      expect(card("blobs")).toHaveTextContent("None recorded as of 11:50 PM");

      act(() => vi.advanceTimersByTime(minute));

      expect(card("blobs")).toHaveTextContent("None recorded as of Dec 24, 2026, 11:50 PM");
    });

    it("stays a bare 0 without a time", () => {
      render(view());

      expect(card("blobs")).toHaveTextContent(/^blobs0$/);
    });
  });

  describe("a time ahead of the browser's clock", () => {
    it.each([second, 45 * second, minute])("reads as just taken %s ms ahead", (ahead) => {
      const { container } = render(view({ sampledAt: { transactions: ago(-ahead) } }));

      expect(shown(container)).toEqual(["less than a minute ago"]);
    });

    it("shows the exact date and time, once, further ahead", () => {
      const { container } = render(view({ sampledAt: { transactions: ago(-minute - 1) } }));

      expect(shown(container)).toEqual(["Dec 24, 2026, 12:01:00 PM"]);
      expect(times(container)[0]?.querySelector(".sr-only")).toBeEmptyDOMElement();
    });
  });

  it.each<[string, unknown]>([
    ["missing", undefined],
    ["null", null],
    ["empty", {}],
    ["without the key", { other: ago(0) }],
    ["null for the key", { transactions: null, blobs: null }],
    ["blank", { transactions: "", blobs: "   " }],
    ["not a date", { transactions: "yesterday", blobs: "2026-02-30T10:00:00Z" }],
    ["a bare number as text", { transactions: "0", blobs: "12" }],
    ["a date without a time", { transactions: "2026-12-24", blobs: "2026" }],
    ["an offset out of range", { transactions: "2026-12-24T10:00+99:00", blobs: "2026-12-24T10:00+02:60" }],
    ["a sign without an offset", { transactions: "2026-12-24T10:00+", blobs: "2026-12-24T10:00-" }],
    ["trailing text", { transactions: "2026-12-24T11:53:00Zjunk", blobs: "2026-12-24T11:53junk" }],
    ["seconds without their colon", { transactions: "2026-12-24T11:5300", blobs: "2026-12-24T11:53.5" }],
    ["a number", { transactions: noon().getTime(), blobs: 0 }],
    ["not an object", "2026-12-24T10:00:00Z"],
  ])("leaves the cards unchanged when sampledAt is %s", (_, sampledAt) => {
    const plain = render(view()).container.innerHTML;
    cleanup();

    const { container } = render(view({ sampledAt: sampledAt as SystemStorageProps["sampledAt"] }));

    expect(container.innerHTML).toBe(plain);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("ignores a key inherited by every object", () => {
    const { container } = render(<SystemStorage {...props} counts={{ constructor: 0 }} sampledAt={{}} />);

    expect(times(container)).toEqual([]);
  });

  it.each([
    "2026-12-24T11:53:00Z",
    "2026-12-24T11:53:00.123456+00:00",
    "2026-12-24 11:53:00+00:00",
    "2026-12-24T13:53+02:00",
    "2026-12-24T13:53:00+0200",
    "2026-12-24T13:53+02",
    "2026-12-24T11:53:00,5Z",
    "2026-12-24 06:53-0500",
    "2026-12-24T11:53",
  ])("reads the ISO 8601 time %s", (at) => {
    vi.setSystemTime(new Date("2026-12-24T12:00:00Z"));
    const { container } = render(view({ sampledAt: { transactions: at } }));

    expect(shown(container)).toEqual(["7 minutes ago"]);
  });

  it("dates some cards and leaves the others unchanged", () => {
    const { container } = render(view({ sampledAt: { transactions: ago(minute), blobs: null } }));

    expect(times(container)).toHaveLength(1);
    expect(card("blobs")).toHaveTextContent(/^blobs0$/);
  });

  it("follows the viewer's locale and time zone", () => {
    vi.stubEnv("TZ", "Pacific/Auckland");
    pinned.locale = "fr-FR";
    // 12:30 on 24 December in Auckland; the sample, 2 hours before, is still the 24th there and the 23rd in UTC.
    vi.setSystemTime(new Date("2026-12-23T23:30:00Z"));
    const { container } = render(view({ sampledAt: { blobs: "2026-12-23T21:30:00Z" } }));

    expect(card("blobs")).toHaveTextContent("None recorded as of 10:30");
    expect(card("blobs")).not.toHaveTextContent("as of 24 déc.");
    expect(times(container)[0]).toHaveAttribute("title", "24 déc. 2026, 10:30:00");
  });

  describe.each([
    ["Europe/Paris", "spring", "2026-03-29T01:00:00Z"],
    ["Europe/Paris", "autumn", "2026-10-25T01:00:00Z"],
    ["America/New_York", "spring", "2026-03-08T07:00:00Z"],
    ["America/New_York", "autumn", "2026-11-01T06:00:00Z"],
  ])("in %s, around the %s clock change", (zone, _, change) => {
    const ageAt = (now: number, age: number) => {
      vi.stubEnv("TZ", zone);
      vi.setSystemTime(now);
      const { container } = render(view({ sampledAt: { transactions: new Date(now - age).toISOString() } }));
      const text = shown(container)[0];
      cleanup();
      return text;
    };

    it.each([
      ["in the hour before", -30 * minute],
      ["in the first hour after", 3 * minute],
      ["late in the first hour after", 45 * minute],
      ["in the second hour after", 80 * minute],
      ["a day after", day + 30 * minute],
    ])("shows the real age %s", (_, offset) => {
      const now = Date.parse(change) + offset;

      expect(ageAt(now, 7 * minute)).toBe("7 minutes ago");
      expect(ageAt(now, 50 * minute)).toBe("about 1 hour ago");
      expect(ageAt(now, 90 * minute)).toBe("about 2 hours ago");
      expect(ageAt(now, day)).toBe("1 day ago");
      expect(ageAt(now, -30 * second)).toBe("less than a minute ago");
    });

    it("shows the age of months and years across it", () => {
      const now = Date.parse(change) + 30 * minute;

      expect(ageAt(now, 45 * day)).toBe("about 2 months ago");
      expect(ageAt(now, 90 * day)).toBe("3 months ago");
      expect(ageAt(now, 400 * day)).toBe("about 1 year ago");
      expect(ageAt(now, 800 * day)).toBe("about 2 years ago");
    });
  });

  describe("server rendered", () => {
    const hydrate = (server: string, element: React.ReactElement) => {
      const container = document.createElement("div");
      container.innerHTML = server;
      document.body.append(container);
      const onRecoverableError = vi.fn();
      const consoleError = vi.spyOn(console, "error");
      let root: ReturnType<typeof hydrateRoot> | undefined;
      act(() => {
        root = hydrateRoot(container, element, { onRecoverableError });
      });
      return {
        container,
        errors: () => [...onRecoverableError.mock.calls, ...consoleError.mock.calls],
        dispose: () => {
          act(() => root?.unmount());
          consoleError.mockRestore();
          container.remove();
        },
      };
    };

    it.each<[string, string, number, string]>([
      ["the age changed", ago(0), 10 * minute, "10 minutes ago"],
      ["midnight passed", ago(0), day, "1 day ago"],
      ["a time ahead got within a minute", ago(-2 * minute), 2 * minute, "less than a minute ago"],
    ])("hydrates without error and shows the current age when %s", (_, at, elapsed, text) => {
      const element = view({ sampledAt: { transactions: at, blobs: at } });
      const server = renderToString(element);
      vi.setSystemTime(noon().getTime() + elapsed);

      const { container, errors, dispose } = hydrate(server, element);

      expect(errors()).toEqual([]);
      expect(shown(container)).toEqual([text, text]);
      const fresh = render(element).container;
      expect(container.innerHTML).toBe(fresh.innerHTML);
      dispose();
    });

    it("shows the browser's locale and zone once hydrated", () => {
      const element = view({ sampledAt: { blobs: ago(minute) } });
      const server = renderToString(element);
      pinned.locale = "fr-FR";

      const { container, errors, dispose } = hydrate(server, element);

      expect(errors()).toEqual([]);
      expect(times(container)[0]).toHaveAttribute("title", "24 déc. 2026, 11:59:00");
      expect(container).toHaveTextContent("None recorded as of 11:59");
      expect(container).not.toHaveTextContent("AM");
      dispose();
    });
  });
});
