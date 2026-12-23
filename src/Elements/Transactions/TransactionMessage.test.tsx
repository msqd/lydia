import { FORMAT_CAP } from "@msqd/lydia/Components/Formatter/bodyLimits";
import { formatFileSize } from "@msqd/lydia/Models/Formatting";
import type { HttpMessage } from "@msqd/lydia/Models/Transactions/types";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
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
