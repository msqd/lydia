import { describe, expect, it } from "vitest";
import { downloadName } from "./downloadName";

describe("downloadName", () => {
  it("keeps the filename the server gave", () => {
    expect(downloadName("report.pdf", "image/png")).toBe("report.pdf");
  });

  it.each([
    ["image/jpeg", "file.jpg"],
    ["image/png", "file.png"],
    ["text/plain; charset=utf-8", "file.txt"],
    ["application/vnd.api+json", "file.json"],
    ["application/atom+xml", "file.xml"],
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
  ])("names a body of %s file.txt, never a page or a script", (mediaType) => {
    expect(downloadName(undefined, mediaType)).toBe("file.txt");
    expect(downloadName(undefined, `${mediaType.toUpperCase()}; charset=utf-8`)).toBe("file.txt");
  });

  it.each(["text/html", "application/javascript", "image/svg+xml"])(
    "keeps the filename the server gave for a body of %s",
    (mediaType) => {
      expect(downloadName("page.html", mediaType)).toBe("page.html");
    },
  );

  it.each([undefined, null, "", "  ", 42, {}, ["a.txt"]])("treats the filename %j as absent", (filename) => {
    expect(downloadName(filename, "image/gif")).toBe("file.gif");
  });

  it.each([undefined, null, "", "  ", 42, {}])("treats the media type %j as absent", (mediaType) => {
    expect(downloadName(undefined, mediaType)).toBe("file.bin");
  });
});
