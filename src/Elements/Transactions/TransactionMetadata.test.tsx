import { ToastProvider } from "@msqd/lydia/Components/Toast";
import { HOSTILE_REQUEST_TARGETS } from "@msqd/lydia/hostileInputs.test-utils";
import { formatDuration } from "@msqd/lydia/Models/Formatting";
import type { DetailedTransaction } from "@msqd/lydia/Models/Transactions/types";
import { NOT_NUMBERS, NOT_TEXTS } from "@msqd/lydia/oddFields.test-utils";
import { stubNavigator } from "@msqd/lydia/stubNavigator.test-utils";
import { act, fireEvent, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { customRender, screen } from "@/Components/Utilities/Testing";

// Testing Library matches the rendered text with its no-break spaces collapsed to plain spaces.
const shown = (milliseconds: number): string => formatDuration(milliseconds).replace(/\u00a0/g, " ");

import { TransactionMetadata } from "./TransactionMetadata";

// The assertions read formatted text: pin its locale, whatever the machine's.
vi.mock("@msqd/lydia/Models/Formatting", async (importOriginal) => {
  const { pinFormattingLocale } = await import("@msqd/lydia/Models/Formatting.test-utils");
  return pinFormattingLocale(await importOriginal<typeof import("@msqd/lydia/Models/Formatting")>(), "en-US");
});

// Headless UI's Transition is replaced so a toast that closes itself is gone at once: the leave animation never
// completes under the fake timers used below, so it would otherwise stay in the DOM. Everything else stays real.
vi.mock("@headlessui/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@headlessui/react")>()),
  Transition: ({ show, children }: { show: boolean; children: ReactNode }) => (show ? children : null),
}));

// The toast provider is the real one, wrapped around each render below. Mocking
// @msqd/lydia/Components/Toast replaced a design-system component this file hands props to, and the
// stub could not have told us whether the copy action reaches a toast at all. See Testing.mdx, What to mock.

const mockTransaction: DetailedTransaction = {
  id: "tx001",
  url: "/api/users/123",
  httpRequestMethod: "GET",
  status: "Successful",
  httpResponseStatusCode: 200,
  timestamp: "2024-03-20T10:30:00Z",
  responseTime: 120,
  client: "Test Client",
  apiName: "Users API",
  userAgentOriginal: "Mozilla/5.0",
  networkPeerAddress: "192.168.1.100",
  tags: { env: "production", version: "api-v2" },
  request: {
    headers: [{ name: "Content-Type", value: "application/json" }],
    body: {},
    contentType: "json",
    size: 100,
  },
  response: {
    headers: [{ name: "Content-Type", value: "application/json" }],
    body: {},
    contentType: "json",
    size: 200,
  },
};

describe("TransactionMetadata", () => {
  it("renders transaction summary in title", () => {
    customRender(
      <ToastProvider>
        <TransactionMetadata transaction={mockTransaction} />
      </ToastProvider>,
    );

    // Check for method badge
    expect(screen.getByText("GET")).toBeInTheDocument();

    // Check for URL path
    expect(screen.getByText("/api/users/123")).toBeInTheDocument();

    // Check for status code (may be split by badge component)
    expect(screen.getByTestId("status-badge-200")).toBeInTheDocument();

    // Check for response time
    expect(screen.getByText(shown(120))).toBeInTheDocument();
  });

  it("renders expanded details when open", () => {
    customRender(
      <ToastProvider>
        <TransactionMetadata transaction={mockTransaction} defaultOpen={true} />
      </ToastProvider>,
    );

    // Check for full URL display (look for one with break-all class)
    expect(screen.getByText("/api/users/123", { selector: "span.break-all" })).toBeInTheDocument();

    // Check for client
    expect(screen.getByText("Test Client")).toBeInTheDocument();

    // Check for user agent
    expect(screen.getByText("Mozilla/5.0")).toBeInTheDocument();

    // Check for the peer address
    expect(screen.getByText("192.168.1.100")).toBeInTheDocument();
  });

  it.each([
    ["a hit", { cacheStatus: "hit" as const }, "Cache HIT"],
    ["a miss", { cacheStatus: "miss" as const }, "Cache MISS"],
    ["a stale", { cacheStatus: "stale" as const }, "Cache STALE"],
    ["a bypass", { cacheStatus: "bypass" as const }, "Cache BYPASS"],
    ["cached true", { cached: true }, "Cache HIT"],
    ["cached false", { cached: false }, "Cache MISS"],
  ])("shows the cache status field for %s", (_label, cache, title) => {
    customRender(
      <ToastProvider>
        <TransactionMetadata transaction={{ ...mockTransaction, ...cache }} defaultOpen={true} />
      </ToastProvider>,
    );

    expect(screen.getByText("Cache Status")).toBeInTheDocument();
    expect(screen.getByTitle(title)).toBeInTheDocument();
  });

  it.each([
    ["no cache information", {}],
    ["an unrecognised status", { cacheStatus: "revalidated" as never }],
  ])("hides the cache status field for %s", (_label, cache) => {
    customRender(
      <ToastProvider>
        <TransactionMetadata transaction={{ ...mockTransaction, ...cache }} defaultOpen={true} />
      </ToastProvider>,
    );

    // The client field proves the details grid rendered, so the absence is not an empty page.
    expect(screen.getByText("Test Client")).toBeInTheDocument();
    expect(screen.queryByText("Cache Status")).not.toBeInTheDocument();
  });

  it("displays tags when provided", () => {
    const tags = { env: "production", severity: "critical" };

    customRender(
      <ToastProvider>
        <TransactionMetadata transaction={mockTransaction} tags={tags} defaultOpen={true} />
      </ToastProvider>,
    );

    expect(screen.getByText("env=production")).toBeInTheDocument();
    expect(screen.getByText("severity=critical")).toBeInTheDocument();
  });

  it("renders a populated tags dict without throwing", () => {
    const tags = { "x-harp-team": "payments", "x-harp-env": "staging" };

    expect(() =>
      customRender(
        <ToastProvider>
          <TransactionMetadata transaction={mockTransaction} tags={tags} defaultOpen={true} />
        </ToastProvider>,
      ),
    ).not.toThrow();
    expect(screen.getByText("x-harp-team=payments")).toBeInTheDocument();
  });

  it("renders any JSON value in a tag, and leaves out those with no text", () => {
    const tags = JSON.parse(
      '{"text":"prod","blank":"","count":0,"flag":false,"none":null,"object":{"toString":null},"nested":{"a":[{}]},"list":[{"b":1}],"empty":[]}',
    );

    customRender(
      <ToastProvider>
        <TransactionMetadata transaction={mockTransaction} tags={tags} defaultOpen={true} />
      </ToastProvider>,
    );

    const badges = screen.getByText("Tags").nextElementSibling as HTMLElement;
    expect([...badges.children].map((badge) => badge.textContent)).toEqual([
      "text=prod",
      "blank=",
      "count=0",
      "flag=false",
    ]);
  });

  it("shows API name when present", () => {
    customRender(
      <ToastProvider>
        <TransactionMetadata transaction={mockTransaction} />
      </ToastProvider>,
    );

    expect(screen.getByText("Users API")).toBeInTheDocument();
  });

  it("handles copy to clipboard", async () => {
    const mockWriteText = vi.fn().mockResolvedValue(undefined);

    // Mock navigator.clipboard
    stubNavigator("clipboard", { writeText: mockWriteText });

    customRender(
      <ToastProvider>
        <TransactionMetadata transaction={mockTransaction} defaultOpen={true} />
      </ToastProvider>,
    );

    // Find the copy button by text content
    const copyButton = screen.getByText("Copy");
    await act(async () => {
      fireEvent.click(copyButton);
    });

    expect(mockWriteText).toHaveBeenCalledWith("GET /api/users/123");
    expect(await screen.findByText("Transaction URL copied to clipboard")).toBeInTheDocument();
  });

  it("reports a rejected clipboard write as an error naming the value to copy by hand", async () => {
    stubNavigator("clipboard", { writeText: vi.fn().mockRejectedValue(new Error("denied")) });

    customRender(
      <ToastProvider>
        <TransactionMetadata transaction={mockTransaction} defaultOpen={true} />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByText("Copy"));

    const alert = await screen.findByText(/GET \/api\/users\/123/, { selector: "p" });
    expect(alert).toBeInTheDocument();
    expect(screen.queryByText(/copied to clipboard/i)).not.toBeInTheDocument();
  });

  it("keeps the not-copied toast on screen until it is dismissed", async () => {
    vi.useFakeTimers();
    try {
      stubNavigator("clipboard", { writeText: vi.fn().mockRejectedValue(new Error("denied")) });

      customRender(
        <ToastProvider>
          <TransactionMetadata transaction={mockTransaction} defaultOpen={true} />
        </ToastProvider>,
      );

      fireEvent.click(screen.getByText("Copy"));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(screen.getByText(/GET \/api\/users\/123/, { selector: "p" })).toBeInTheDocument();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(10_000);
      });

      expect(screen.getByText(/GET \/api\/users\/123/, { selector: "p" })).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("still closes the copied toast by itself", async () => {
    vi.useFakeTimers();
    try {
      stubNavigator("clipboard", { writeText: vi.fn().mockResolvedValue(undefined) });

      customRender(
        <ToastProvider>
          <TransactionMetadata transaction={mockTransaction} defaultOpen={true} />
        </ToastProvider>,
      );

      fireEvent.click(screen.getByText("Copy"));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(screen.getByText(/copied to clipboard/i)).toBeInTheDocument();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(10_000);
      });

      expect(screen.queryByText(/copied to clipboard/i)).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("calculates and displays TPDEX score correctly", () => {
    // Test satisfactory response time (<=100ms)
    const fastTransaction = { ...mockTransaction, responseTime: 50 };
    const { rerender } = customRender(
      <ToastProvider>
        <TransactionMetadata transaction={fastTransaction} />
      </ToastProvider>,
    );

    // Should show excellent TPDEX badge
    expect(screen.getByText(shown(50))).toBeInTheDocument();

    // Test tolerable response time (100-500ms)
    const moderateTransaction = { ...mockTransaction, responseTime: 300 };
    rerender(
      <ToastProvider>
        <TransactionMetadata transaction={moderateTransaction} />
      </ToastProvider>,
    );
    expect(screen.getByText(shown(300))).toBeInTheDocument();

    // Test frustrating response time (>500ms)
    const slowTransaction = { ...mockTransaction, responseTime: 1000 };
    rerender(
      <ToastProvider>
        <TransactionMetadata transaction={slowTransaction} />
      </ToastProvider>,
    );
    expect(screen.getByText(shown(1000))).toBeInTheDocument();
  });

  it("shows the duration in the list's format in the header and the Duration field", () => {
    customRender(
      <ToastProvider>
        <TransactionMetadata transaction={{ ...mockTransaction, responseTime: 1234 }} defaultOpen={true} />
      </ToastProvider>,
    );

    expect(screen.getAllByText(shown(1234))).toHaveLength(2);
    expect(screen.queryByText(/1234/)).not.toBeInTheDocument();
  });

  it("keeps the summary nodes across rerenders", () => {
    const { rerender } = customRender(
      <ToastProvider>
        <TransactionMetadata transaction={mockTransaction} />
      </ToastProvider>,
    );
    const method = screen.getByText("GET");
    const path = screen.getByText("/api/users/123");
    const status = screen.getByTestId("status-badge-200");
    const duration = screen.getByText(shown(120));

    rerender(
      <ToastProvider>
        <TransactionMetadata transaction={{ ...mockTransaction, responseTime: 130 }} />
      </ToastProvider>,
    );

    expect(screen.getByText("GET")).toBe(method);
    expect(screen.getByText("/api/users/123")).toBe(path);
    expect(screen.getByTestId("status-badge-200")).toBe(status);
    expect(screen.getByText(shown(130))).toBe(duration);
  });

  it("applies custom className", () => {
    const { container } = customRender(
      <ToastProvider>
        <TransactionMetadata transaction={mockTransaction} className="custom-class" />
      </ToastProvider>,
    );

    expect(container.firstChild).toHaveClass("custom-class");
  });
});

describe("TransactionMetadata with a hostile request target", () => {
  it.each(HOSTILE_REQUEST_TARGETS)("renders %j as received", (url) => {
    const { container } = customRender(
      <ToastProvider>
        <TransactionMetadata transaction={{ ...mockTransaction, url }} />
      </ToastProvider>,
    );

    const shown = Array.from(container.querySelectorAll("[title]"))
      .filter((element) => element.getAttribute("title") === url)
      .map((element) => element.textContent)
      .join("");
    expect(shown).toBe(url);
  });
});

describe("TransactionMetadata, a transaction with nothing recorded", () => {
  const reason = "No end was recorded for this transaction.";
  const show = (overrides: Partial<DetailedTransaction>) =>
    customRender(
      <ToastProvider>
        <TransactionMetadata transaction={{ ...mockTransaction, ...overrides }} defaultOpen />
      </ToastProvider>,
    );
  const title = () => screen.getByRole("button", { name: /\/api\/users\/123/ });
  const field = (name: string) =>
    screen.getByText(name, { selector: "div.text-gray-500" }).parentElement as HTMLElement;

  it("shows the abandoned badge in the top line and in the duration field, which says why", () => {
    show({ status: "Abandoned", responseTime: undefined });

    expect(within(title()).getByText("Abandoned")).toBeInTheDocument();
    expect(within(field("Duration")).getByText("Abandoned")).toBeInTheDocument();
    expect(within(field("Duration")).getByText(reason)).toBeInTheDocument();
    expect(screen.queryByText("TPDEX")).not.toBeInTheDocument();
  });

  it("shows the badge even with a duration, and no estimated grade", () => {
    show({ status: "Abandoned" });

    expect(within(field("Duration")).getByText("Abandoned")).toBeInTheDocument();
    expect(screen.queryByText(shown(120))).not.toBeInTheDocument();
    expect(screen.queryByText("TPDEX")).not.toBeInTheDocument();
  });

  it.each([undefined, null])("leaves the TPDEX field out with neither a score nor a duration (%s)", (responseTime) => {
    show({ responseTime });

    expect(within(field("Duration")).getByRole("img", { name: "No duration" })).toHaveTextContent("—");
    expect(screen.queryByText("TPDEX")).not.toBeInTheDocument();
    expect(screen.queryByText(reason)).not.toBeInTheDocument();
  });

  it("keeps the TPDEX field for a measured score", () => {
    show({ responseTime: null, tpdex: 90 });

    expect(within(field("TPDEX")).getByRole("img", { name: "TPDEX B, 90 out of 100" })).toBeInTheDocument();
  });

  it.each([undefined, null])(
    "leaves a status code of %s out of the top line, with its arrow",
    (httpResponseStatusCode) => {
      show({ httpResponseStatusCode });

      expect(within(title()).queryByRole("img", { name: "No status code" })).not.toBeInTheDocument();
      expect(within(title()).queryByTestId(/status-badge/)).not.toBeInTheDocument();
      expect(within(title()).queryByTestId("status-arrow")).not.toBeInTheDocument();
      expect(within(field("Status")).getByRole("img", { name: "No status code" })).toHaveTextContent("—");
    },
  );

  it("keeps the status and its arrow in the top line of a finished transaction", () => {
    show({ responseTime: 0 });

    expect(within(title()).getByTestId("status-badge-200")).toBeInTheDocument();
    expect(within(title()).queryByTestId("status-arrow")).toBeInTheDocument();
    expect(within(field("Duration")).getByText(shown(0))).toBeInTheDocument();
    expect(within(field("TPDEX")).getByRole("img", { name: /^Estimated TPDEX A\+\+/ })).toBeInTheDocument();
  });
});

describe("TransactionMetadata, time to first byte", () => {
  const metadata = (overrides: Partial<DetailedTransaction>, defaultOpen = true) => (
    <ToastProvider>
      <TransactionMetadata
        transaction={{ ...mockTransaction, responseTime: 4000, ...overrides }}
        defaultOpen={defaultOpen}
      />
    </ToastProvider>
  );
  const show = (overrides: Partial<DetailedTransaction>) => customRender(metadata(overrides));
  const duration = () => screen.getByText("Duration", { selector: "div.text-gray-500" }).parentElement as HTMLElement;
  const text = () => within(duration()).getByText(/to first byte$/);
  const bar = () => duration().querySelector<HTMLElement>('div[aria-hidden="true"]');
  const filled = () => (bar()?.firstElementChild as HTMLElement | null | undefined)?.style.width;

  it("draws its share of the duration under it, then says it", () => {
    show({ ttfb: 1000 });

    expect(filled()).toBe("25%");
    expect(text()).toHaveTextContent(`${shown(1000)} to first byte`);
    expect(
      within(duration())
        .getByText(shown(4000))
        .compareDocumentPosition(bar() as HTMLElement),
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(bar()?.compareDocumentPosition(text())).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it("shows a first byte of 0 with an empty bar", () => {
    show({ ttfb: 0 });

    expect(filled()).toBe("0%");
    expect(text()).toHaveTextContent(`${shown(0)} to first byte`);
  });

  it.each([
    ["equal to the duration", 4000, 4000, "100%"],
    ["1 of 100,000", 1, 100_000, "2%"],
    ["huge", 1e300, 2e300, "50%"],
    ["fractional", 120.6, 4000, "3%"],
    ["below a millisecond", 0.04, 4000, "2%"],
  ])("draws a first byte %s", (_label, ttfb, responseTime, width) => {
    show({ ttfb, responseTime });

    expect(filled()).toBe(width);
    // Written as the duration is.
    expect(text().textContent).toBe(`${formatDuration(ttfb)} to first byte`);
  });

  it.each([
    ["no duration", { responseTime: undefined }],
    ["a null duration", { responseTime: null }],
    ["a duration that is not a number", { responseTime: Number.NaN }],
    ["an infinite duration", { responseTime: Number.POSITIVE_INFINITY }],
    ["a negative duration", { responseTime: -5 }],
    ["a duration of 0", { responseTime: 0 }],
    ["a duration of 0 and a first byte of 0", { responseTime: 0, ttfb: 0 }],
    ["a duration shorter than the first byte", { responseTime: 100 }],
    ["an abandoned transaction", { status: "Abandoned" as const }],
  ])("says it without a bar for %s", (_label, overrides) => {
    show({ ttfb: 120, ...overrides });

    expect(text()).toBeInTheDocument();
    expect(bar()).not.toBeInTheDocument();
  });

  it("follows the Abandoned badge and its reason", () => {
    show({ ttfb: 120, status: "Abandoned" });

    const reason = within(duration()).getByText("No end was recorded for this transaction.");
    expect(reason.compareDocumentPosition(text())).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(within(duration()).getByText("Abandoned")).toBeInTheDocument();
  });

  it.each([
    ["missing", undefined],
    ["null", null],
    ["negative", -1],
    ["not a number", Number.NaN],
    ["infinite", Number.POSITIVE_INFINITY],
    ["a string", "120" as unknown as number],
  ])("leaves the metadata unchanged for a first byte that is %s", (_label, ttfb) => {
    const { container, rerender } = show({});
    const without = container.innerHTML;

    rerender(metadata({ ttfb }));

    expect(container.innerHTML).toBe(without);
  });

  it("keeps it out of the top line", () => {
    show({ ttfb: 120 });

    const title = screen.getByRole("button", { name: /\/api\/users\/123/ });
    expect(title).not.toHaveTextContent(/first byte/);
    expect(screen.getAllByText(/first byte/)).toHaveLength(1);
  });

  it("renders on a server", () => {
    const html = renderToString(metadata({ ttfb: 1000 }));

    expect(html).toContain("to first byte");
    expect(html).toContain("width:25%");
  });
});

describe("TransactionMetadata with an odd optional field", () => {
  const open = (overrides: Record<string, unknown>, tags?: null) =>
    customRender(
      <ToastProvider>
        <TransactionMetadata
          transaction={{ ...mockTransaction, ...overrides } as DetailedTransaction}
          {...(tags === null && { tags })}
          defaultOpen
        />
      </ToastProvider>,
    );

  it.each(NOT_TEXTS)("leaves the Client field out for %s", (_label, client) => {
    open({ client });

    expect(screen.getByText("Created")).toBeInTheDocument();
    expect(screen.queryByText("Client")).not.toBeInTheDocument();
  });

  it.each(NOT_TEXTS)("leaves the User Agent field out for %s", (_label, userAgentOriginal) => {
    open({ userAgentOriginal });

    expect(screen.getByText("Created")).toBeInTheDocument();
    expect(screen.queryByText("User Agent")).not.toBeInTheDocument();
  });

  it.each(NOT_TEXTS)("leaves the Peer Address field out for %s", (_label, networkPeerAddress) => {
    open({ networkPeerAddress });

    expect(screen.getByText("Created")).toBeInTheDocument();
    expect(screen.queryByText("Peer Address")).not.toBeInTheDocument();
  });

  it.each(NOT_NUMBERS)("shows no status code, and no arrow to one, for %s", (_label, httpResponseStatusCode) => {
    open({ httpResponseStatusCode });

    expect(screen.getByRole("img", { name: "No status code" })).toBeInTheDocument();
    expect(screen.queryByTestId("status-arrow")).not.toBeInTheDocument();
  });

  it.each(NOT_NUMBERS)("estimates the TPDEX from the duration for %s", (_label, tpdex) => {
    open({ tpdex });

    expect(screen.getAllByRole("img", { name: /^Estimated TPDEX/ })).toHaveLength(2);
  });

  it.each(NOT_NUMBERS)("shows no TPDEX without a duration for %s", (_label, tpdex) => {
    open({ tpdex, responseTime: null });

    expect(screen.queryByText("TPDEX")).not.toBeInTheDocument();
  });

  it.each(NOT_TEXTS)("shows the duration as recorded, and no Abandoned, for a status of %s", (_label, status) => {
    open({ status });

    expect(screen.getAllByText(shown(120))).toHaveLength(2);
    expect(screen.queryByText("Abandoned")).not.toBeInTheDocument();
  });

  it.each(NOT_TEXTS)("shows no Cache Status for %s", (_label, cacheStatus) => {
    open({ cacheStatus, cached: undefined });

    expect(screen.queryByText("Cache Status")).not.toBeInTheDocument();
  });

  it("takes null for the tags", () => {
    open({}, null);

    expect(screen.getByText("Created")).toBeInTheDocument();
    expect(screen.queryByText("Tags")).not.toBeInTheDocument();
  });

  it("shows a client, a user agent and a peer address that have text", () => {
    open({ client: " a ", userAgentOriginal: "b", networkPeerAddress: "c" });

    for (const field of ["Client", "User Agent", "Peer Address"]) {
      expect(screen.getByText(field)).toBeInTheDocument();
    }
  });

  it("reads none of the names a field had before", () => {
    // As data no compiler checked would still carry them.
    open({
      ...{ statusCode: 418, userAgent: "old-agent", remoteAddress: "198.51.100.9" },
      httpResponseStatusCode: undefined,
      userAgentOriginal: undefined,
      networkPeerAddress: undefined,
    });

    expect(screen.getByRole("img", { name: "No status code" })).toBeInTheDocument();
    expect(screen.queryByTestId("status-arrow")).not.toBeInTheDocument();
    expect(screen.queryByText("User Agent")).not.toBeInTheDocument();
    expect(screen.queryByText("Peer Address")).not.toBeInTheDocument();
  });
});
