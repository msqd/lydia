import { FORMAT_CAP } from "@msqd/lydia/Components/Formatter/bodyLimits";
import { formatFileSize } from "@msqd/lydia/Models/Formatting";
import type { HttpHeader } from "@msqd/lydia/Models/Http/headers";
import { fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { customRender, screen } from "@/Components/Utilities/Testing";
import { ContentRenderer } from "./ContentRenderer";

// The assertions read formatted text: pin its locale, whatever the machine's.
vi.mock("@msqd/lydia/Models/Formatting", async (importOriginal) => {
  const { pinFormattingLocale } = await import("@msqd/lydia/Models/Formatting.test-utils");
  return pinFormattingLocale(await importOriginal<typeof import("@msqd/lydia/Models/Formatting")>(), "en-US");
});

const PDF = "data:application/pdf;base64,JVBERi0=";
const header = (name: string, value: string): HttpHeader => ({ name, value });

describe("ContentRenderer", () => {
  describe("empty body", () => {
    it.each([[""], [undefined]])("renders an explicit text for %j", (content) => {
      const { container } = customRender(<ContentRenderer content={content} contentType="json" />);
      expect(screen.getByText("Empty body")).toBeInTheDocument();
      expect(container).toMatchSnapshot();
    });

    it("renders the same text for a null content, as a JSON backend sends it", () => {
      customRender(<ContentRenderer content={null as unknown as undefined} contentType="json" />);
      expect(screen.getByText("Empty body")).toBeInTheDocument();
    });
  });

  describe("deeply nested body", () => {
    it("shows a notice instead of throwing", () => {
      const content = JSON.parse("[".repeat(6000) + "]".repeat(6000)) as unknown[];
      customRender(<ContentRenderer content={content} contentType="json" />);
      expect(screen.getByRole("alert")).toHaveTextContent("cannot be displayed");
    });
  });

  describe("code", () => {
    it("renders a JSON document", () => {
      const { container } = customRender(<ContentRenderer content={{ a: 1 }} contentType="json" />);
      expect(container).toMatchSnapshot();
    });

    it("renders text", () => {
      customRender(<ContentRenderer content="hello world" contentType="text" />);
      expect(screen.getByText(/hello world/)).toBeInTheDocument();
    });

    it("serializes a document once, however often it renders", () => {
      const stringify = vi.spyOn(JSON, "stringify");
      const content = { a: 1 };
      const { rerender } = customRender(<ContentRenderer content={content} contentType="json" />);
      const afterMount = stringify.mock.calls.filter(([value]) => value === content).length;

      rerender(<ContentRenderer content={content} contentType="json" maxHeight={200} />);

      expect(stringify.mock.calls.filter(([value]) => value === content)).toHaveLength(afterMount);
      stringify.mockRestore();
    });

    it("renders an array without a content type", () => {
      customRender(<ContentRenderer content={[1, 2]} />);
      expect(screen.getByText(/\[/)).toBeInTheDocument();
    });
  });

  describe("image", () => {
    it("renders a data URL with a download", () => {
      const { container } = customRender(
        <ContentRenderer content="data:image/png;base64,iVBORw0KGgo=" contentType="image" />,
      );
      expect(screen.getByRole("img", { name: "Response image" })).toHaveAttribute(
        "src",
        expect.stringMatching(/^data:/),
      );
      expect(screen.getByRole("button", { name: /download/i })).toBeInTheDocument();
      expect(container).toMatchSnapshot();
    });

    it("renders a placeholder with the content length", () => {
      const { container } = customRender(
        <ContentRenderer
          content="[Binary image data]"
          contentType="image"
          headers={[header("content-length", "2048")]}
        />,
      );
      expect(screen.getByText("[Binary image data]")).toBeInTheDocument();
      expect(screen.getByText(`Size: ${formatFileSize(2048)}`)).toBeInTheDocument();
      expect(container).toMatchSnapshot();
    });

    it("falls back instead of throwing on an object body", () => {
      const { container } = customRender(<ContentRenderer content={{ not: "an image" }} contentType="image" />);
      expect(screen.getByText("Image content")).toBeInTheDocument();
      expect(container).toMatchSnapshot();
    });
  });

  describe("binary", () => {
    it("renders the generic view with size, filename and download", () => {
      const { container } = customRender(
        <ContentRenderer
          content="[Binary data]"
          contentType="binary"
          headers={[
            header("Content-Type", "application/octet-stream"),
            header("Content-Length", "10"),
            header("Content-Disposition", 'attachment; filename="data.bin"'),
          ]}
        />,
      );
      expect(screen.getByText(`Size: ${formatFileSize(10)}`)).toBeInTheDocument();
      expect(screen.getByText("Filename: data.bin")).toBeInTheDocument();
      expect(container).toMatchSnapshot();
    });

    it("defaults the filename", () => {
      customRender(<ContentRenderer content="[Binary data]" contentType="binary" />);
      expect(screen.getByText("Filename: file.bin")).toBeInTheDocument();
    });

    it("shows the size prop ahead of Content-Length, and 0 as a size", () => {
      customRender(
        <ContentRenderer
          content="[Binary data]"
          contentType="binary"
          size={0}
          headers={[header("Content-Length", "10")]}
        />,
      );
      expect(screen.getByText(`Size: ${formatFileSize(0)}`)).toBeInTheDocument();
    });

    it.each(["abc", "", "-5", null])("shows no size for a Content-Length of %j", (value) => {
      const headers = [{ name: "Content-Length", value }] as unknown as HttpHeader[];
      customRender(<ContentRenderer content="[Binary data]" contentType="binary" headers={headers} />);
      expect(screen.queryByText(/^Size:/)).not.toBeInTheDocument();
    });

    it.each([null, "", "  "])("names the file after its media type when Content-Disposition is %j", (value) => {
      const headers = [
        { name: "Content-Disposition", value },
        header("Content-Type", "application/pdf"),
      ] as unknown as HttpHeader[];
      customRender(<ContentRenderer content="[Binary data]" contentType="binary" headers={headers} />);
      expect(screen.getByText("Filename: file.pdf")).toBeInTheDocument();
    });

    it("decodes an extended filename", () => {
      customRender(
        <ContentRenderer
          content="[Binary data]"
          contentType="binary"
          headers={[header("Content-Disposition", "attachment; filename*=UTF-8''%E2%82%AC%20rates.html")]}
        />,
      );
      expect(screen.getByText("Filename: € rates.html")).toBeInTheDocument();
    });

    it("renders an object body as JSON text instead of throwing", () => {
      const { container } = customRender(<ContentRenderer content={{ parsed: true }} contentType="binary" />);
      expect(screen.getByText(/"parsed": true/)).toBeInTheDocument();
      expect(container).toMatchSnapshot();
    });

    it("renders an array body as JSON text instead of throwing", () => {
      customRender(<ContentRenderer content={[1]} contentType="binary" />);
      expect(screen.getByText(/\[\s*1\s*\]/)).toBeInTheDocument();
    });
  });

  describe("media type", () => {
    it("renders JSON whatever the parameters", () => {
      customRender(<ContentRenderer content={{ a: 1 }} mediaType="application/json; charset=utf-8" />);
      expect(screen.getByText(/"a"/)).toBeInTheDocument();
    });

    it("renders an image data URL for an image media type with parameters", () => {
      customRender(<ContentRenderer content="data:image/png;base64,iVBORw0KGgo=" mediaType="image/png; q=1" />);
      expect(screen.getByRole("img", { name: "Response image" })).toBeInTheDocument();
    });

    it("decides over the deprecated content type", () => {
      customRender(<ContentRenderer content="[Binary data]" contentType="json" mediaType="application/octet-stream" />);
      expect(screen.getByText(/Filename:/)).toBeInTheDocument();
    });

    it("decides over the Content-Type header", () => {
      customRender(
        <ContentRenderer
          content="[Binary data]"
          mediaType="application/octet-stream"
          headers={[header("Content-Type", "application/json")]}
        />,
      );
      expect(screen.getByText(/Filename:/)).toBeInTheDocument();
    });

    it("previews a PDF from the media type alone", () => {
      customRender(<ContentRenderer content={PDF} mediaType="application/pdf; x=1" />);
      expect(screen.getByTitle("PDF Preview")).toBeInTheDocument();
    });

    it("shows HTML as source text, never as markup", () => {
      const { container } = customRender(
        <ContentRenderer
          content={'<img src=x onerror="alert(1)"><script>alert(2)</script><b>bold</b>'}
          mediaType="text/html; charset=utf-8"
        />,
      );
      expect(screen.getByText(/alert\(2\)/)).toBeInTheDocument();
      expect(container.querySelector("script, img, b, iframe, object, embed")).toBeNull();
    });

    it("shows JSON text that looks like markup as text", () => {
      const { container } = customRender(
        <ContentRenderer content={{ html: "<script>alert(1)</script>" }} mediaType="application/json" />,
      );
      expect(container.querySelector("script")).toBeNull();
    });
  });

  describe("a null source", () => {
    const nullSource = null as unknown as undefined;

    it.each([[null], [""], [undefined]])("renders an empty body for content %j", (content) => {
      customRender(<ContentRenderer content={content as undefined} source={nullSource} />);
      expect(screen.getByText("Empty body")).toBeInTheDocument();
    });

    it("renders a non-empty content unchanged", () => {
      customRender(<ContentRenderer content="plain text" contentType="text" source={nullSource} />);
      expect(screen.getByText("plain text")).toBeInTheDocument();
    });

    it.each([[null], [""], [undefined]])("still renders the source card of a source with content %j", (content) => {
      customRender(
        <ContentRenderer
          content={content as undefined}
          mediaType="application/pdf"
          source={{ url: "https://x.test/a.pdf" }}
        />,
      );
      expect(screen.getByRole("link", { name: /download/i })).toBeInTheDocument();
    });
  });

  describe("source", () => {
    const BIN = { url: "https://files.example.com/export.bin", size: 10485760 };
    const named = [header("Content-Disposition", 'attachment; filename="export.bin"')];
    let fetchSpy: ReturnType<typeof vi.spyOn>;
    let xhrOpen: ReturnType<typeof vi.spyOn>;
    let beacon: ReturnType<typeof vi.fn>;
    let imageSpy: ReturnType<typeof vi.fn>;
    const originalImage = window.Image;

    beforeEach(() => {
      fetchSpy = vi.spyOn(globalThis, "fetch");
      xhrOpen = vi.spyOn(XMLHttpRequest.prototype, "open");
      beacon = vi.fn();
      Object.defineProperty(navigator, "sendBeacon", { value: beacon, configurable: true });
      imageSpy = vi.fn();
      window.Image = imageSpy as unknown as typeof Image;
    });
    afterEach(() => {
      vi.restoreAllMocks();
      window.Image = originalImage;
    });

    const expectNoRequest = (container: HTMLElement) => {
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(xhrOpen).not.toHaveBeenCalled();
      expect(beacon).not.toHaveBeenCalled();
      expect(imageSpy).not.toHaveBeenCalled();
      expect(container.querySelector("img, iframe, object, embed, video, audio, source, link, script")).toBeNull();
    };

    it("shows a binary body as a file card with its name, media type, size and a download", () => {
      const { container } = customRender(
        <ContentRenderer mediaType="application/octet-stream" source={BIN} headers={named} />,
      );
      expect(screen.getByText("export.bin")).toBeInTheDocument();
      expect(screen.getByText("application/octet-stream · 10 MB")).toBeInTheDocument();
      const link = screen.getByRole("link", { name: "Download" });
      expect(link).toHaveAttribute("href", BIN.url);
      expect(link).toHaveAttribute("download", "export.bin");
      expectNoRequest(container);
      expect(container).toMatchSnapshot();
    });

    it("titles a body without a filename after the notice", () => {
      const { container } = customRender(<ContentRenderer mediaType="application/octet-stream; x=1" source={BIN} />);
      expect(screen.getByText("Binary content, not shown.")).toBeInTheDocument();
      expect(screen.getByText("application/octet-stream · 10 MB")).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Download" })).toHaveAttribute("download", "file.bin");
      expect(container).toMatchSnapshot();
    });

    it.each([
      ["absent", undefined],
      ["negative", -1],
      ["not a number", Number.NaN],
      ["infinite", Number.POSITIVE_INFINITY],
      ["fractional", 1.5],
    ])("reads size unknown when the size is %s", (_, size) => {
      customRender(<ContentRenderer mediaType="application/pdf" source={{ url: BIN.url, size }} />);
      expect(screen.getByText("application/pdf · size unknown")).toBeInTheDocument();
    });

    it.each([0, 1, 1536, 3 * 1024 ** 3])("formats %d bytes", (size) => {
      customRender(<ContentRenderer mediaType="application/pdf" source={{ url: BIN.url, size }} />);
      expect(screen.getByText(`application/pdf · ${formatFileSize(size)}`)).toBeInTheDocument();
    });

    it("reads the size of the source before the message size and Content-Length", () => {
      customRender(
        <ContentRenderer
          mediaType="application/pdf"
          source={{ url: BIN.url, size: 2048 }}
          size={67}
          headers={[header("Content-Length", "5")]}
        />,
      );
      expect(screen.getByText("application/pdf · 2 kB")).toBeInTheDocument();
    });

    it("never previews a PDF from a source", () => {
      const { container } = customRender(
        <ContentRenderer mediaType="application/pdf" source={{ url: BIN.url, size: 5 }} />,
      );
      expect(screen.queryByTitle("PDF Preview")).not.toBeInTheDocument();
      expectNoRequest(container);
    });

    it("treats a source with no media type at all as binary", () => {
      customRender(<ContentRenderer source={{ url: BIN.url }} />);
      expect(screen.getByText("Binary content, not shown.")).toBeInTheDocument();
      expect(screen.getByText("unknown type · size unknown")).toBeInTheDocument();
    });

    it("falls back to the Content-Type header for the media type", () => {
      customRender(<ContentRenderer source={BIN} headers={[header("Content-Type", "application/zip; x=1")]} />);
      expect(screen.getByText("application/zip · 10 MB")).toBeInTheDocument();
    });

    it("prints the media type over the Content-Type header", () => {
      customRender(
        <ContentRenderer
          mediaType="application/pdf; x=1"
          source={BIN}
          headers={[header("Content-Type", "application/zip")]}
        />,
      );
      expect(screen.getByText("application/pdf · 10 MB")).toBeInTheDocument();
    });

    it("lets a legacy contentType decide the kind of a source body, not the header, and prints the header", () => {
      customRender(
        <ContentRenderer contentType="json" source={BIN} headers={[header("Content-Type", "application/zip; x=1")]} />,
      );
      expect(screen.getByText("Content not shown.")).toBeInTheDocument();
      expect(screen.getByText("application/zip · 10 MB")).toBeInTheDocument();
    });

    it("lets the Content-Type header decide the kind of a source body when there is no mediaType nor contentType", () => {
      customRender(<ContentRenderer source={BIN} headers={[header("Content-Type", "application/json")]} />);
      expect(screen.getByText("Content not shown.")).toBeInTheDocument();
      expect(screen.queryByText("Binary content, not shown.")).not.toBeInTheDocument();
    });

    it("does not pretend a text body is binary when there is nothing to show it from", () => {
      const { container } = customRender(<ContentRenderer mediaType="application/json" source={BIN} />);
      expect(screen.getByText("Content not shown.")).toBeInTheDocument();
      expect(screen.queryByText("Binary content, not shown.")).not.toBeInTheDocument();
      expectNoRequest(container);
    });

    it("keeps the in-memory content when there is both", () => {
      customRender(<ContentRenderer content={{ a: 1 }} mediaType="application/json" source={BIN} />);
      expect(screen.getByText(/"a"/)).toBeInTheDocument();
      expect(screen.queryByRole("link")).not.toBeInTheDocument();
    });

    it("draws an image from its URL without a request of its own", () => {
      const url = "https://files.example.com/chart.png";
      const { container } = customRender(
        <ContentRenderer
          mediaType="image/png"
          source={{ url, size: 2048 }}
          headers={[header("Content-Disposition", 'inline; filename="chart.png"')]}
        />,
      );
      const image = screen.getByRole("img", { name: "chart.png" });
      expect(image).toHaveAttribute("src", url);
      expect(image).toHaveAttribute("referrerpolicy", "no-referrer");
      expect(container.querySelectorAll("img")).toHaveLength(1);
      expect(screen.getByRole("link", { name: "Download" })).toHaveAttribute("href", url);
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(xhrOpen).not.toHaveBeenCalled();
      expect(imageSpy).not.toHaveBeenCalled();
      expect(container).toMatchSnapshot();
    });

    it("draws an SVG from its URL in an <img> only, where scripts do not run", () => {
      const { container } = customRender(
        <ContentRenderer mediaType="image/svg+xml" source={{ url: "https://files.example.com/a.svg" }} />,
      );
      expect(container.querySelectorAll("img")).toHaveLength(1);
      expect(container.querySelector("iframe, object, embed, svg:not([aria-hidden]), script")).toBeNull();
    });

    it("treats an empty content as absent when a source is given", () => {
      customRender(<ContentRenderer content="" mediaType="application/octet-stream" source={BIN} headers={named} />);
      expect(screen.queryByText("Empty body")).not.toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Download" })).toHaveAttribute("href", BIN.url);
    });

    it("hides a right-to-left override in a filename from the card and the download name", () => {
      customRender(
        <ContentRenderer
          mediaType="application/octet-stream"
          source={BIN}
          headers={[header("Content-Disposition", "attachment; filename*=UTF-8''invoice%E2%80%AEfdp.exe")]}
        />,
      );
      expect(screen.getByText("invoicefdp.exe")).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Download" })).toHaveAttribute("download", "invoicefdp.exe");
    });

    describe("hostile URL", () => {
      it.each([
        ["javascript:alert(1)"],
        ["JaVaScRiPt:alert(1)"],
        ["java\tscript:alert(1)"],
        [" javascript:alert(1)"],
        ["data:text/html,<script>alert(1)</script>"],
        ["vbscript:msgbox(1)"],
      ])("never makes %j a link", (url) => {
        const { container } = customRender(
          <ContentRenderer mediaType="application/octet-stream" source={{ url, size: 1 }} />,
        );
        expect(container.querySelector("a")).toBeNull();
        expect(container.innerHTML).not.toMatch(/href=/i);
        expect(screen.getByText(/Download unavailable/)).toBeInTheDocument();
        expectNoRequest(container);
      });

      it.each([["javascript:alert(1)"], ["data:image/svg+xml,<svg onload=alert(1)>"]])(
        "never makes %j an image source",
        (url) => {
          const { container } = customRender(<ContentRenderer mediaType="image/png" source={{ url }} />);
          expect(container.querySelector("img, a")).toBeNull();
          expect(screen.getByText("image/png · size unknown")).toBeInTheDocument();
          expect(screen.getByText("Content not shown.")).toBeInTheDocument();
        },
      );
    });
  });

  describe("PDF", () => {
    it("previews a PDF data URL in a frame that sends no referrer", () => {
      const { container } = customRender(
        <ContentRenderer content={PDF} contentType="binary" headers={[header("Content-Type", "application/pdf")]} />,
      );
      const frame = screen.getByTitle("PDF Preview");
      expect(frame).toHaveAttribute("src", PDF);
      expect(frame).toHaveAttribute("referrerpolicy", "no-referrer");
      expect(container).toMatchSnapshot();
    });

    it("accepts a media type with parameters and any case", () => {
      customRender(
        <ContentRenderer
          content={PDF}
          contentType="binary"
          headers={[header("Content-Type", "Application/PDF; charset=binary")]}
        />,
      );
      expect(screen.getByTitle("PDF Preview")).toBeInTheDocument();
    });

    it("accepts data URL parameters", () => {
      customRender(
        <ContentRenderer
          content="data:application/pdf;name=a.pdf;base64,JVBERi0="
          contentType="binary"
          headers={[header("Content-Type", "application/pdf")]}
        />,
      );
      expect(screen.getByTitle("PDF Preview")).toBeInTheDocument();
    });

    it.each([
      ["a data URL of a lookalike type", "data:application/pdfx;base64,JVBERi0=", "application/pdf"],
      ["a lookalike Content-Type", PDF, "application/pdfx"],
      ["a lookalike Content-Type suffix", PDF, "text/x-pdf"],
      ["a missing Content-Type", PDF, undefined],
    ])("falls back to the generic view for %s", (_, content, contentTypeHeader) => {
      customRender(
        <ContentRenderer
          content={content}
          contentType="binary"
          headers={contentTypeHeader ? [header("Content-Type", contentTypeHeader)] : []}
        />,
      );
      expect(screen.queryByTitle("PDF Preview")).not.toBeInTheDocument();
      expect(screen.getByText(/Filename:/)).toBeInTheDocument();
    });
  });
  describe("download names", () => {
    const urls = { createObjectURL: URL.createObjectURL, revokeObjectURL: URL.revokeObjectURL };
    let saved: string[];
    beforeEach(() => {
      saved = [];
      URL.createObjectURL = vi.fn(() => "blob:mock");
      URL.revokeObjectURL = vi.fn();
      vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
        saved.push(this.download);
      });
    });
    afterEach(() => {
      vi.restoreAllMocks();
      Object.assign(URL, urls);
    });

    const downloadedName = () => {
      fireEvent.click(screen.getByRole("button", { name: /download/i }));
      return saved[0];
    };

    it("names a large text body after its media type", () => {
      customRender(<ContentRenderer content={"x".repeat(FORMAT_CAP + 1)} mediaType="text/csv" />);
      expect(downloadedName()).toBe("file.csv");
    });

    it("names a large text body without a media type file.txt", () => {
      customRender(<ContentRenderer content={"x".repeat(FORMAT_CAP + 1)} contentType="text" />);
      expect(downloadedName()).toBe("file.txt");
    });

    it("names a large XML body file.txt", () => {
      customRender(<ContentRenderer content={"x".repeat(FORMAT_CAP + 1)} mediaType="application/xml" />);
      expect(downloadedName()).toBe("file.txt");
    });

    it("names an XML body kept by URL file.txt", () => {
      customRender(
        <ContentRenderer mediaType="application/atom+xml" source={{ url: "https://files.example.com/1" }} />,
      );
      expect(screen.getByRole("link", { name: /download/i })).toHaveAttribute("download", "file.txt");
    });

    it("names an image after its media type", () => {
      customRender(<ContentRenderer content="data:image/jpeg;base64,/9j/4AAQ" mediaType="image/jpeg" />);
      expect(downloadedName()).toBe("file.jpg");
    });

    it("names an image without a media type file.png", () => {
      customRender(<ContentRenderer content="data:image/png;base64,iVBORw0KGgo=" contentType="image" />);
      expect(downloadedName()).toBe("file.png");
    });

    it.each(["application/octet-stream", "text/html"])(
      "names a data URL image after its own media type, not the %s header",
      (headerType) => {
        customRender(
          <ContentRenderer
            content="data:image/png;base64,iVBORw0KGgo="
            contentType="image"
            headers={[header("Content-Type", headerType)]}
          />,
        );
        expect(downloadedName()).toBe("file.png");
      },
    );

    it("names a PDF after its Content-Disposition filename", () => {
      customRender(
        <ContentRenderer
          content={PDF}
          mediaType="application/pdf"
          headers={[header("Content-Disposition", 'attachment; filename="invoice.pdf"')]}
        />,
      );
      expect(downloadedName()).toBe("invoice.pdf");
    });

    it("names a PDF without a filename file.pdf", () => {
      customRender(<ContentRenderer content={PDF} mediaType="application/pdf" />);
      expect(downloadedName()).toBe("file.pdf");
    });

    it("names a binary body after its media type", () => {
      customRender(<ContentRenderer content="[Binary data]" mediaType="application/zip" />);
      expect(downloadedName()).toBe("file.zip");
    });
  });
});
