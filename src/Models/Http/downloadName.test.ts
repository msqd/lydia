import { describe, expect, it } from "vitest";
import { downloadName } from "./downloadName";

describe("downloadName", () => {
  it("keeps the filename the server gave", () => {
    expect(downloadName("report.pdf", "image/png")).toBe("report.pdf");
  });

  it("reads a filename or a media type of Unicode spaces as absent", () => {
    expect(downloadName("\u00a0\u3000", "image/png")).toBe("file.png");
    expect(downloadName(undefined, "\u00a0\u3000")).toBe("file.bin");
  });

  it.each([
    ["image/jpeg", "file.jpg"],
    ["image/png", "file.png"],
    ["text/plain; charset=utf-8", "file.txt"],
    ["application/vnd.api+json", "file.json"],
    ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "file.bin"],
    ["application/x-unknown", "file.bin"],
    ["constructor", "file.bin"],
    ["__proto__", "file.bin"],
  ])("names a body of %s %s", (mediaType, expected) => {
    expect(downloadName(undefined, mediaType)).toBe(expected);
  });

  it.each([
    "text/html",
    "application/xhtml+xml",
    "application/javascript",
    "text/javascript",
    "application/x-javascript",
    "application/ecmascript",
    "text/ecmascript",
    "image/svg+xml",
    "text/xml",
    "application/xml",
    "application/rss+xml",
    "application/atom+xml",
  ])("names a body of %s file.txt, never a page or a script", (mediaType) => {
    expect(downloadName(undefined, mediaType)).toBe("file.txt");
    expect(downloadName(undefined, `${mediaType.toUpperCase()}; charset=utf-8`)).toBe("file.txt");
  });

  it.each(["Text/XML", " Application/Rss+Xml ; Charset=ISO-8859-1", 'application/soap+xml; action="urn:a"'])(
    "names a body of %s file.txt",
    (mediaType) => {
      expect(downloadName(undefined, mediaType)).toBe("file.txt");
    },
  );

  it.each([
    ["page.html", "text/html"],
    ["app.js", "application/javascript"],
    ["logo.svg", "image/svg+xml"],
    ["books.xml", "text/xml"],
    ["books.xml", "application/xml; charset=utf-8"],
    ["feed.xml", "application/rss+xml"],
  ])("keeps the filename %s the server gave for a body of %s", (filename, mediaType) => {
    expect(downloadName(filename, mediaType)).toBe(filename);
  });

  it.each([undefined, null, "", "  ", 42, {}, ["a.txt"]])("treats the filename %j as absent", (filename) => {
    expect(downloadName(filename, "image/gif")).toBe("file.gif");
  });

  it.each([undefined, null, "", "  ", 42, {}])("treats the media type %j as absent", (mediaType) => {
    expect(downloadName(undefined, mediaType)).toBe("file.bin");
  });
});
