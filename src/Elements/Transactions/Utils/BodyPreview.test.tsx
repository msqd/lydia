import { FORMAT_CAP, PREVIEW_SIZE } from "@msqd/lydia/Components/Formatter/bodyLimits";
import { HOSTILE_MARKUP } from "@msqd/lydia/hostileInputs.test-utils";
import { formatFileSize } from "@msqd/lydia/Models/Formatting";
import { fireEvent } from "@testing-library/react";
import { refractor } from "refractor/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { customRender, screen } from "@/Components/Utilities/Testing";
import { ContentRenderer } from "./ContentRenderer";

// The assertions read formatted text: pin its locale, whatever the machine's.
vi.mock("@msqd/lydia/Models/Formatting", async (importOriginal) => {
  const { pinFormattingLocale } = await import("@msqd/lydia/Models/Formatting.test-utils");
  return pinFormattingLocale(await importOriginal<typeof import("@msqd/lydia/Models/Formatting")>(), "en-US");
});

const overCap = (markup: string) => `${markup}${"y".repeat(FORMAT_CAP)}`;
const bigHtml = overCap(HOSTILE_MARKUP.join(""));

describe("body too large to format", () => {
  afterEach(() => vi.restoreAllMocks());

  it.each(HOSTILE_MARKUP)("shows only the start of a body opening with %j, as text", (markup) => {
    const body = overCap(markup);
    const highlight = vi.spyOn(refractor, "highlight");
    const { container } = customRender(<ContentRenderer content={body} contentType="html" />);

    const preview = screen.getByLabelText("Body preview");
    expect(preview.textContent).toBe(body.slice(0, PREVIEW_SIZE));
    expect(screen.getByRole("status")).toHaveTextContent(
      `Showing the first ${formatFileSize(PREVIEW_SIZE)} of ${formatFileSize(body.length)}.`,
    );
    expect(container.querySelector("script, img")).toBeNull();
    expect(highlight).not.toHaveBeenCalled();
  });

  it("is a named region a keyboard can scroll", () => {
    customRender(<ContentRenderer content={bigHtml} contentType="html" />);

    expect(screen.getByRole("region", { name: "Body preview" })).toHaveAttribute("tabindex", "0");
  });

  it("offers the whole body as plain text and goes back", () => {
    const highlight = vi.spyOn(refractor, "highlight");
    const { container } = customRender(<ContentRenderer content={bigHtml} contentType="html" />);

    fireEvent.click(screen.getByRole("button", { name: "Show all" }));
    expect(screen.queryByLabelText("Body preview")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      `Showing all ${formatFileSize(bigHtml.length)} as plain text, not reformatted.`,
    );
    expect(container.querySelector("script, img")).toBeNull();
    expect(highlight).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Show preview only" }));
    expect(screen.getByLabelText("Body preview")).toBeInTheDocument();
  });

  it("downloads the whole body, not the preview", () => {
    const blobs: BlobPart[][] = [];
    vi.stubGlobal(
      "Blob",
      class {
        constructor(parts: BlobPart[]) {
          blobs.push(parts);
        }
      },
    );
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:x");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    customRender(<ContentRenderer content={bigHtml} contentType="html" />);

    fireEvent.click(screen.getByRole("button", { name: /download/i }));
    expect(blobs[0]).toEqual([bigHtml]);
    vi.unstubAllGlobals();
  });

  it("starts from the preview again for another body", () => {
    const other = `other${"z".repeat(FORMAT_CAP)}`;
    const { rerender } = customRender(<ContentRenderer content={bigHtml} contentType="html" />);
    fireEvent.click(screen.getByRole("button", { name: "Show all" }));

    rerender(<ContentRenderer content={other} contentType="html" />);
    expect(screen.getByLabelText("Body preview")).toBeInTheDocument();
  });

  it("previews an object body whose text is over the cap", () => {
    customRender(<ContentRenderer content={{ data: "x".repeat(FORMAT_CAP) }} contentType="json" />);
    expect(screen.getByLabelText("Body preview")).toBeInTheDocument();
  });

  it("leaves a body at the cap to the code view", () => {
    customRender(<ContentRenderer content={"y".repeat(FORMAT_CAP)} contentType="html" />);
    expect(screen.queryByLabelText("Body preview")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Too large to highlight");
  });

  it.each([
    ["a binary body", "binary"],
    ["an image body", "image"],
  ] as const)("does not preview %s", (_, contentType) => {
    customRender(<ContentRenderer content={"x".repeat(FORMAT_CAP + 1)} contentType={contentType} />);
    expect(screen.queryByLabelText("Body preview")).not.toBeInTheDocument();
  });
});
