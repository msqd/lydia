import { describe, expect, it } from "vitest";
import { mediaTypeEssence, mediaTypeKind } from "./mediaType";

describe("mediaTypeKind", () => {
  it.each([
    ["application/json", "json"],
    ["application/json; charset=utf-8", "json"],
    ["Application/JSON;charset=UTF-8", "json"],
    ["  application/json  ", "json"],
    ["application/problem+json", "json"],
    ["application/xml", "xml"],
    ["text/xml; charset=utf-8", "xml"],
    ["application/atom+xml", "xml"],
    ["text/html", "html"],
    ["TEXT/HTML; charset=utf-8", "html"],
    ["text/plain", "text"],
    ["text/css", "text"],
    ["application/javascript", "text"],
    ["application/x-www-form-urlencoded", "text"],
    ["image/png", "image"],
    ["image/png; q=1", "image"],
    ["IMAGE/JPEG", "image"],
    ["image/svg+xml", "image"],
    ["application/pdf", "binary"],
    ["application/octet-stream", "binary"],
    ["multipart/form-data; boundary=x", "binary"],
    ["", "binary"],
    ["json", "binary"],
    ["application/", "binary"],
    ["/json", "binary"],
    [";application/json", "binary"],
  ])("maps %j to %s", (mediaType, kind) => {
    expect(mediaTypeKind(mediaType)).toBe(kind);
  });

  it.each([
    ["a lookalike subtype", "application/jsonx"],
    ["a lookalike html", "text/htmlx"],
    ["html as a suffix", "application/x+html"],
  ])("never takes %s for json or html", (_, mediaType) => {
    expect(mediaTypeKind(mediaType)).not.toBe("json");
    expect(mediaTypeKind(mediaType)).not.toBe("html");
  });

  it("only folds ASCII letters, so a Unicode lookalike of the type is not an image", () => {
    expect(mediaTypeKind("ımage/png")).toBe("binary");
  });
});

describe("mediaTypeEssence", () => {
  it.each([
    ["application/json; charset=utf-8", "application/json"],
    ["  Image/PNG ; q=1", "image/png"],
    ["text/plain", "text/plain"],
  ])("reduces %j to %s", (mediaType, essence) => {
    expect(mediaTypeEssence(mediaType)).toBe(essence);
  });
});
