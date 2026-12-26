import { FORMAT_CAP } from "@msqd/lydia/Components/Formatter/bodyLimits";
import { NOT_LISTS, throwingEntry } from "@msqd/lydia/headerValues.test-utils";
import { formatFileSize } from "@msqd/lydia/Models/Formatting";
import type { HttpMessage } from "@msqd/lydia/Models/Transactions/types";
import { NOT_NUMBERS, NOT_TEXTS, OBJECTS } from "@msqd/lydia/oddFields.test-utils";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TransactionMessage } from "./TransactionMessage";

const message: HttpMessage = {
  headers: [
    { name: "Content-Type", value: "application/json" },
    { name: "Set-Cookie", value: "session=b7f3a1c9; Path=/; HttpOnly" },
    { name: "set-cookie", value: "csrf=9d2e4f81; Path=/; Secure" },
    { name: "set-cookie", value: "locale=en-GB; Path=/" },
  ],
  contentType: "json",
};

describe("TransactionMessage", () => {
  it("renders every occurrence of a repeated header", () => {
    render(<TransactionMessage title="Response" message={message} defaultOpen={true} />);

    expect(screen.getByText("session=b7f3a1c9; Path=/; HttpOnly")).toBeInTheDocument();
    expect(screen.getByText("csrf=9d2e4f81; Path=/; Secure")).toBeInTheDocument();
    expect(screen.getByText("locale=en-GB; Path=/")).toBeInTheDocument();
  });

  it("keeps names that differ only in case as separate rows", () => {
    render(<TransactionMessage title="Response" message={message} defaultOpen={true} />);

    expect(screen.getByText("Set-Cookie:")).toBeInTheDocument();
    expect(screen.getAllByText("set-cookie:")).toHaveLength(2);
  });

  it.each(["Request", "Response"])("puts the %s headers in a named group with a tab stop", (title) => {
    render(<TransactionMessage title={title} message={message} />);

    const group = screen.getByRole("group", { name: `${title} headers` });
    expect(group).toHaveAttribute("tabindex", "0");
    expect(group).toHaveTextContent("Content-Type:");
  });

  it("renders headers in the order they arrived", () => {
    const { container } = render(<TransactionMessage title="Response" message={message} defaultOpen={true} />);

    const names = Array.from(container.querySelectorAll(".font-mono span:first-child")).map((span) => span.textContent);
    expect(names).toEqual(["Content-Type:", "Set-Cookie:", "set-cookie:", "set-cookie:"]);
  });
});

describe("TransactionMessage with a body too large to format", () => {
  const big: HttpMessage = { ...message, body: "y".repeat(FORMAT_CAP + 1), contentType: "html" };

  it("starts collapsed, however defaultOpen is set", () => {
    render(<TransactionMessage title="Response" message={big} defaultOpen={true} />);
    expect(screen.getByRole("button", { name: /Response/ })).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByLabelText("Body preview")).not.toBeInTheDocument();
  });

  it("shows the preview once opened", () => {
    render(<TransactionMessage title="Response" message={big} defaultOpen={true} />);
    fireEvent.click(screen.getByRole("button", { name: /Response/ }));
    expect(screen.getByLabelText("Body preview")).toBeInTheDocument();
  });

  it("keeps a smaller body open", () => {
    render(<TransactionMessage title="Response" message={{ ...message, body: "{}" }} defaultOpen={true} />);
    expect(screen.getByRole("button", { name: /Response/ })).toHaveAttribute("aria-expanded", "true");
  });
});

describe("TransactionMessage body kind and source", () => {
  it("starts a JSON object body over the format cap folded, as it is shown as a preview", () => {
    const body = { text: "y".repeat(FORMAT_CAP + 1) };
    render(<TransactionMessage title="Response" message={{ headers: [], body, mediaType: "application/json" }} />);
    expect(screen.getByRole("button", { name: /Response/ })).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(screen.getByRole("button", { name: /Response/ }));
    expect(screen.getByLabelText("Body preview")).toBeInTheDocument();
  });

  it("lets mediaType decide ahead of contentType", () => {
    const body = "y".repeat(FORMAT_CAP + 1);
    render(
      <TransactionMessage
        title="Response"
        message={{ headers: [], body, mediaType: "image/png", contentType: "html" }}
      />,
    );
    expect(screen.getByRole("button", { name: /Response/ })).toHaveAttribute("aria-expanded", "true");
  });

  it("renders the source card of a body given only as a source", () => {
    const source = { url: "https://files.test/report.pdf", size: 2048 };
    render(<TransactionMessage title="Response" message={{ headers: [], mediaType: "application/pdf", source }} />);
    expect(screen.getByText("Body")).toBeInTheDocument();
    expect(screen.getByText(/application\/pdf/)).toBeInTheDocument();
  });

  it.each([0, 512, 2048])("shows a body size of %d with formatFileSize", (size) => {
    render(<TransactionMessage title="Response" message={{ headers: [], body: "{}", size }} />);
    expect(screen.getByText(formatFileSize(size))).toBeInTheDocument();
  });

  it.each([undefined, null, -1, "12", Number.NaN])("shows no size for %j", (size) => {
    const raw = { headers: [], body: "{}", size } as unknown as HttpMessage;
    render(<TransactionMessage title="Response" message={raw} />);
    expect(screen.queryByText(/^(byte|kB|NaN|-?\d+)/)).not.toBeInTheDocument();
  });

  it("shows the size of the message ahead of Content-Length on a placeholder", () => {
    const raw: HttpMessage = {
      headers: [{ name: "Content-Length", value: "10" }],
      body: "[Binary data]",
      mediaType: "application/octet-stream",
      size: 2048,
    };
    render(<TransactionMessage title="Response" message={raw} />);
    expect(screen.getByText(`Size: ${formatFileSize(2048)}`)).toBeInTheDocument();
  });

  it("falls back on Content-Length for the size of a source card", () => {
    const raw: HttpMessage = {
      headers: [{ name: "Content-Length", value: "2048" }],
      mediaType: "application/pdf",
      source: { url: "https://files.test/report.pdf" },
    };
    render(<TransactionMessage title="Response" message={raw} />);
    expect(screen.getByText(`application/pdf · ${formatFileSize(2048)}`)).toBeInTheDocument();
  });

  it("names the download of a source after its media type", () => {
    const raw: HttpMessage = {
      headers: [],
      mediaType: "application/pdf",
      source: { url: "https://files.test/report" },
    };
    render(<TransactionMessage title="Response" message={raw} />);
    expect(screen.getByRole("link", { name: "Download" })).toHaveAttribute("download", "file.pdf");
  });

  it("renders a null mediaType like an absent one", () => {
    const body = "y".repeat(FORMAT_CAP + 1);
    const raw = { headers: [], body, mediaType: null, contentType: "html" } as unknown as HttpMessage;
    render(<TransactionMessage title="Response" message={raw} defaultOpen={true} />);
    expect(screen.getByRole("button", { name: /Response/ })).toHaveAttribute("aria-expanded", "false");
  });

  it("renders a message with a throwing getter on a field it ignores", () => {
    const hostile = { headers: [], body: "{}" };
    Object.defineProperty(hostile, "internal", {
      enumerable: true,
      get() {
        throw new Error("unrelated getter read");
      },
    });
    render(<TransactionMessage title="Response" message={hostile} defaultOpen={true} />);
    expect(screen.getByText("Body")).toBeInTheDocument();
  });

  it.each([null, 42])("renders a source body whose Content-Type header value is %s", (value) => {
    const raw = {
      headers: [{ name: "Content-Type", value }],
      source: { url: "https://example.com/file" },
    } as unknown as HttpMessage;
    render(<TransactionMessage title="Response" message={raw} defaultOpen={true} />);
    expect(screen.getByText("Body")).toBeInTheDocument();
  });

  it.each([null, ""])("guards the body section: none for body %j and a null source", (body) => {
    const raw = { headers: [], body, source: null } as unknown as HttpMessage;
    render(<TransactionMessage title="Response" message={raw} />);
    expect(screen.queryByText("Body")).not.toBeInTheDocument();
  });

  it("renders a source whose url is null", () => {
    const raw = { headers: [], source: { url: null } } as unknown as HttpMessage;
    render(<TransactionMessage title="Response" message={raw} defaultOpen={true} />);
    expect(screen.getByText("Body")).toBeInTheDocument();
  });

  it.each([42, {}])("renders a mediaType that is not a string (%j)", (mediaType) => {
    const raw = { headers: [], body: "{}", mediaType } as unknown as HttpMessage;
    render(<TransactionMessage title="Response" message={raw} defaultOpen={true} />);
    expect(screen.getByText("Body")).toBeInTheDocument();
  });

  it("renders the source card of a body that is null next to a source", () => {
    const raw = {
      headers: [],
      body: null,
      mediaType: "application/pdf",
      source: { url: "https://files.test/report.pdf" },
    } as unknown as HttpMessage;
    render(<TransactionMessage title="Response" message={raw} defaultOpen={true} />);
    expect(screen.getByText(/application\/pdf/)).toBeInTheDocument();
    expect(screen.queryByText("null")).not.toBeInTheDocument();
  });

  it("renders a blank mediaType like an absent one", () => {
    const raw = { headers: [], body: { id: 7 }, mediaType: "" } as unknown as HttpMessage;
    render(<TransactionMessage title="Response" message={raw} defaultOpen={true} />);
    expect(screen.queryByText(/file\.bin/)).not.toBeInTheDocument();
    expect(screen.getByText(/"id"/)).toBeInTheDocument();
  });

  it("renders a blank Content-Type value like an absent one", () => {
    const raw = {
      headers: [{ name: "Content-Type", value: "" }],
      source: { url: "https://files.test/blob" },
    } as unknown as HttpMessage;
    render(<TransactionMessage title="Response" message={raw} defaultOpen={true} />);
    expect(screen.getByText(/unknown type/)).toBeInTheDocument();
  });

  it("shows no body section without a body or a source", () => {
    render(<TransactionMessage title="Response" message={{ headers: [] }} />);
    expect(screen.queryByText("Body")).not.toBeInTheDocument();
  });
});

describe("TransactionMessage one size per body", () => {
  const MISSING = Symbol("missing");
  const invalidSizes = [MISSING, null, "", "  ", "abc", "12", {}, -1, 1.5, Number.NaN];
  // A header value is a string: anything else, or anything but digits, counts as absent.
  const invalidLengths = [MISSING, null, "", "  ", "abc", 12, true, "-1", "1.5", "NaN"];

  interface Sizes {
    source?: unknown;
    message?: unknown;
    length?: unknown;
  }

  const sourceMessage = ({ source = MISSING, message = MISSING, length = MISSING }: Sizes) =>
    ({
      headers: length === MISSING ? [] : [{ name: "Content-Length", value: length }],
      mediaType: "application/pdf",
      source: { url: "https://files.test/report.pdf", ...(source === MISSING ? {} : { size: source }) },
      ...(message === MISSING ? {} : { size: message }),
    }) as unknown as HttpMessage;

  const headerSize = () => screen.getByText("Body").nextElementSibling?.textContent;

  const expectSize = (sizes: Sizes, size: number | undefined) => {
    render(<TransactionMessage title="Response" message={sourceMessage(sizes)} />);
    expect(headerSize()).toBe(size === undefined ? undefined : formatFileSize(size));
    expect(screen.getByText(/^application\/pdf · /).textContent).toBe(
      `application/pdf · ${size === undefined ? "size unknown" : formatFileSize(size)}`,
    );
  };

  it("takes source.size ahead of message.size and Content-Length", () => {
    expectSize({ source: 100, message: 5000, length: "9000" }, 100);
  });

  it("takes message.size ahead of Content-Length", () => {
    expectSize({ message: 5000, length: "9000" }, 5000);
  });

  it("takes Content-Length when it is the only size", () => {
    expectSize({ length: "9000" }, 9000);
  });

  it("takes a Content-Length made of digits between spaces", () => {
    expectSize({ length: " 12 " }, 12);
  });

  it.each([
    ["source.size", { source: 0, message: 5, length: "9" }],
    ["message.size", { message: 0, length: "9" }],
    ["Content-Length", { length: "0" }],
  ])("takes a %s of 0 as a size", (_, sizes) => {
    expectSize(sizes, 0);
  });

  it.each(invalidSizes)("skips a source.size of %s", (source) => {
    expectSize({ source, message: 5000, length: "9000" }, 5000);
  });

  it.each(invalidSizes)("skips a message.size of %s", (message) => {
    expectSize({ message, length: "9000" }, 9000);
  });

  it.each(invalidSizes)("has no size with a source.size and a message.size of %s", (value) => {
    expectSize({ source: value, message: value }, undefined);
  });

  it.each(invalidLengths)("has no size with a Content-Length of %s", (length) => {
    expectSize({ length }, undefined);
  });

  it("ignores source.size for a body in memory", () => {
    const message: HttpMessage = {
      headers: [{ name: "Content-Length", value: "9000" }],
      body: "[Binary data]",
      mediaType: "application/octet-stream",
      source: { url: "https://files.test/report.pdf", size: 100 },
    };
    render(<TransactionMessage title="Response" message={message} />);
    expect(headerSize()).toBe(formatFileSize(9000));
    expect(screen.getByText(`Size: ${formatFileSize(9000)}`)).toBeInTheDocument();
  });
});

describe("TransactionMessage resolves its body once", () => {
  it.each(["application/json", "application/octet-stream"])("stringifies an object body of %s once", (mediaType) => {
    const body = { id: 7 };
    const stringify = vi.spyOn(JSON, "stringify");
    render(<TransactionMessage title="Response" message={{ headers: [], body, mediaType }} />);
    expect(stringify.mock.calls.filter(([value]) => value === body)).toHaveLength(1);
  });
});

describe("TransactionMessage malformed headers", () => {
  const malformed = [[{}], [{ name: 42, value: "x" }], [null], null, {}, "Content-Type", 42];

  it.each(malformed.map((headers) => [JSON.stringify(headers), headers]))(
    "renders a message with headers %s, open or folded",
    (_, headers) => {
      for (const content of [{}, { body: "{}" }, { source: { url: "https://files.test/blob" } }]) {
        for (const defaultOpen of [true, false]) {
          const raw = { headers, ...content } as unknown as HttpMessage;
          const { unmount } = render(<TransactionMessage title="Response" message={raw} defaultOpen={defaultOpen} />);
          expect(screen.getByRole("button", { name: /Response/ })).toHaveAttribute(
            "aria-expanded",
            String(defaultOpen),
          );
          unmount();
        }
      }
    },
  );
});

describe("TransactionMessage baseline headers", () => {
  const headers = [
    { name: "Accept", value: "application/json" },
    { name: "Host", value: "upstream.internal" },
    { name: "X-Forwarded-For", value: "203.0.113.7" },
  ];
  const baselineHeaders = [
    { name: "Accept", value: "application/json" },
    { name: "Host", value: "api.example.com" },
    { name: "Proxy-Authorization", value: "Basic Zm9v" },
  ];

  // One string per row: its marker's label, if any, then its text.
  const rows = (raw: unknown) => {
    const { unmount } = render(<TransactionMessage title="Request" message={raw as HttpMessage} />);
    const group = screen.getByRole("group", { name: "Request headers" });
    const read = Array.from(group.querySelectorAll(".font-mono > div"), (row) => {
      const marker = row.querySelector('[role="img"]')?.getAttribute("aria-label");
      const [name, value] = Array.from(row.querySelectorAll("span:not([class*='w-4'])"), (span) => span.textContent);
      return `${marker ?? "-"} ${name} ${value}`;
    });
    unmount();
    return read;
  };
  const plain = ["- Accept: application/json", "- Host: upstream.internal", "- X-Forwarded-For: 203.0.113.7"];

  it("shows what changed from the baseline", () => {
    expect(rows({ headers, baselineHeaders })).toEqual([
      "- Accept: application/json",
      "removed Host: api.example.com",
      "added Host: upstream.internal",
      "added X-Forwarded-For: 203.0.113.7",
      "removed Proxy-Authorization: Basic Zm9v",
    ]);
  });

  it("reads every header as added against an empty baseline", () => {
    expect(rows({ headers, baselineHeaders: [] })).toEqual(plain.map((row) => row.replace("-", "added")));
  });

  it.each([undefined, null, "Accept: */*", { Accept: "*/*" }, 42, true])(
    "shows the headers alone when the baseline is %j",
    (value) => {
      expect(rows({ headers, baselineHeaders: value })).toEqual(plain);
    },
  );

  const nameless = [null, undefined, "Accept", 42, {}, { name: null, value: "x" }, { name: 42, value: "x" }];

  it("skips the entries with no string name, on both sides of the diff", () => {
    expect(rows({ headers: [...nameless, ...headers], baselineHeaders: [...nameless, ...headers] })).toEqual(plain);
  });

  // The same name on both sides: only the value tells the two apart.
  const compare = (before: unknown, now: unknown) =>
    rows({ headers: [{ name: "X-F", value: now }], baselineHeaders: [{ name: "X-F", value: before }] });
  const changed = (before: string, now: string) => [`removed X-F: ${before}`, `added X-F: ${now}`];
  const circular = () => {
    const value: Record<string, unknown> = {};
    value.self = value;
    return value;
  };
  const throwing = (method: "toString" | "toJSON") => ({
    [method]() {
      throw new Error(method);
    },
  });

  it.each<[unknown, unknown, string, string]>([
    [42, 43, "42", "43"],
    [true, false, "true", "false"],
    [null, undefined, "null", "undefined"],
    [null, "", "null", ""],
    [0, "", "0", ""],
    [Number.NaN, null, "NaN", "null"],
    [["a"], ["a", "evil"], '["a"]', '["a","evil"]'],
    [["a", "b"], ["ab"], '["a","b"]', '["ab"]'],
    [{ a: 1 }, { a: 2 }, '{"a":1}', '{"a":2}'],
    [{ a: { b: [1] } }, { a: { b: [2] } }, '{"a":{"b":[1]}}', '{"a":{"b":[2]}}'],
    [1n, 2n, "1", "2"],
  ])("reads %o and %o as different values", (before, now, shownBefore, shownNow) => {
    expect(compare(before, now)).toEqual(changed(shownBefore, shownNow));
  });

  it.each<[unknown, unknown, string]>([
    [42, 42, "42"],
    [42, "42", "42"],
    [0, 0, "0"],
    [Number.NaN, Number.NaN, "NaN"],
    [null, null, "null"],
    [["a", "b"], ["a", "b"], '["a","b"]'],
    [{ a: { b: 1 } }, { a: { b: 1 } }, '{"a":{"b":1}}'],
    [{ toString: 1 }, { toString: 1 }, '{"toString":1}'],
    [10n, "10", "10"],
  ])("reads %o and %o as the same value", (before, now, shown) => {
    expect(compare(before, now)).toEqual([`- X-F: ${shown}`]);
  });

  it.each<[string, unknown]>([
    ["a throwing toString", throwing("toString")],
    ["a throwing toJSON", throwing("toJSON")],
    ["a circular object", circular()],
    ["a symbol", Symbol("a")],
    ["a function", () => 1],
    ["a Map", new Map([["a", 1]])],
    ["a nested BigInt", [1n]],
    ["a nested NaN", [Number.NaN]],
    ["a nested undefined", { a: undefined }],
  ])("never reads %s as unchanged, even against itself", (_, value) => {
    expect(compare(value, value)).toEqual(changed("[unreadable baseline value]", "[unreadable value]"));
  });

  it("never reads the text of a marker as an unreadable value", () => {
    const value = Symbol("a");
    expect(compare("[unreadable value]", value)).toEqual(changed("[unreadable value]", "[unreadable value]"));
    expect(compare(value, "[unreadable baseline value]")).toEqual(
      changed("[unreadable baseline value]", "[unreadable baseline value]"),
    );
  });

  it("reads each value of a long list once", () => {
    const toJSON = vi.fn(() => "v");
    const list = Array.from({ length: 2000 }, (_, index) => ({ name: `X-${index}`, value: { toJSON } }));
    render(<TransactionMessage title="Request" message={{ headers: list, baselineHeaders: list } as never} />);
    expect(toJSON).toHaveBeenCalledTimes(4000);
  });

  it.each([undefined, null, {}, "Content-Type", 42])("renders a folded message with headers %j", (value) => {
    const raw = { headers: value, baselineHeaders } as unknown as HttpMessage;
    render(<TransactionMessage title="Request" message={raw} defaultOpen={false} />);
    expect(screen.getByRole("button", { name: /Request/ })).toHaveAttribute("aria-expanded", "false");
  });

  it.each<[string, unknown, string]>([
    ["an object", { a: 1 }, '{"a":1}'],
    ["an array", ["a", "b"], '["a","b"]'],
    ["null", null, "null"],
  ])("shows %s as text without a baseline", (_, value, shown) => {
    expect(rows({ headers: [{ name: "Content-Type", value }] })).toEqual([`- Content-Type: ${shown}`]);
  });

  it.each(["Content-Type", "Content-Length", "Content-Disposition"])(
    "renders a %s header whose value getter throws",
    (name) => {
      expect(rows({ headers: [throwingEntry(name)], body: "{}" })).toEqual([`- ${name}: [unreadable value]`]);
    },
  );

  it.each(NOT_LISTS)("reads headers %j as no headers", (value) => {
    for (const raw of [{ headers: value }, { headers: value, baselineHeaders }]) {
      const view = render(<TransactionMessage title="Request" message={raw as unknown as HttpMessage} />);
      expect(screen.getByText("No headers")).toBeInTheDocument();
      view.unmount();
    }
  });

  it("takes nothing but the header rows from the baseline", () => {
    const raw: HttpMessage = {
      headers: [],
      baselineHeaders: [
        { name: "Content-Type", value: "image/png" },
        { name: "Content-Length", value: "9999999" },
        { name: "Content-Disposition", value: "attachment; filename=before.png" },
      ],
      body: "{}",
    };
    const view = render(<TransactionMessage title="Request" message={{ ...raw, baselineHeaders: undefined }} />);
    const body = () => screen.getByText("Body").closest("div")?.parentElement?.outerHTML;
    const expected = body();
    view.rerender(<TransactionMessage title="Request" message={raw} />);
    expect(body()).toBe(expected);
  });
});

describe("TransactionMessage with an odd optional field", () => {
  const open = (fields: Record<string, unknown>) =>
    render(<TransactionMessage title="Response" message={{ headers: [], ...fields } as HttpMessage} defaultOpen />);

  // Any object is a source: its url is checked where it becomes a link.
  const notSources = NOT_TEXTS.filter(
    ([, value]) => typeof value !== "object" || value === null || Array.isArray(value),
  );

  it.each(notSources)("has no Body section for a source of %s", (_label, source) => {
    open({ source });

    expect(screen.queryByText("Body")).not.toBeInTheDocument();
  });

  it.each(OBJECTS)("draws a source with no url (%s) without a link", (_label, url) => {
    open({ source: { url } });

    expect(screen.getByText("Download unavailable: unsupported link.")).toBeInTheDocument();
  });

  it.each([0, 42, false, true])("shows the body %j, which is data", (body) => {
    open({ body });

    expect(screen.getByText("Body")).toBeInTheDocument();
    expect(screen.getByText(String(body))).toBeInTheDocument();
  });

  it.each(NOT_TEXTS)("shows a JSON body as usual for a mediaType of %s", (_label, mediaType) => {
    open({ body: { id: 7 }, mediaType });

    expect(screen.getByText(/"id"/)).toBeInTheDocument();
  });

  it.each(NOT_TEXTS)("shows a source card as usual for a contentType of %s", (_label, contentType) => {
    open({ source: { url: "https://files.test/blob" }, contentType });

    expect(screen.getByText("unknown type · size unknown")).toBeInTheDocument();
    expect(screen.getByText("Binary content, not shown.")).toBeInTheDocument();
  });

  it.each(NOT_NUMBERS)("shows no size for a size of %s", (_label, size) => {
    open({ source: { url: "https://files.test/blob", size }, size });

    expect(screen.getByText("unknown type · size unknown")).toBeInTheDocument();
  });

  it("takes null for every optional field", () => {
    open({ baselineHeaders: null, body: null, contentType: null, mediaType: null, source: null, size: null });

    expect(screen.queryByText("Body")).not.toBeInTheDocument();
  });
});
