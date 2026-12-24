import { FORMAT_CAP } from "@msqd/lydia/Components/Formatter/bodyLimits";
import { describe, expect, it } from "vitest";
import { resolveBody } from "./bodyKind";

const big = "y".repeat(FORMAT_CAP + 1);

describe("resolveBody", () => {
  it("lets mediaType decide the kind ahead of contentType", () => {
    expect(resolveBody({ content: "{}", mediaType: "application/json", contentType: "text" }).kind).toBe("json");
  });

  it("falls back to contentType when there is no mediaType", () => {
    expect(resolveBody({ content: "x", contentType: "html" }).kind).toBe("html");
  });

  it("treats a null mediaType as absent", () => {
    expect(resolveBody({ content: "x", mediaType: null, contentType: "html" }).kind).toBe("html");
    expect(resolveBody({ content: "x", mediaType: null }).kind).toBeUndefined();
    expect(resolveBody({ source: { url: "https://x.test/a" }, mediaType: null }).kind).toBe("binary");
  });

  it("leaves the kind open for in-memory content with no type", () => {
    expect(resolveBody({ content: "x" }).kind).toBeUndefined();
  });

  it("ignores the Content-Type header for in-memory content", () => {
    const headers = [{ name: "Content-Type", value: "application/json" }];
    expect(resolveBody({ content: "x", headers }).kind).toBeUndefined();
  });

  it("resolves a source body from the header, else as binary", () => {
    const source = { url: "https://x.test/a" };
    const headers = [{ name: "Content-Type", value: "image/png" }];
    expect(resolveBody({ source, headers }).kind).toBe("image");
    expect(resolveBody({ source }).kind).toBe("binary");
    expect(resolveBody({ source, contentType: "json", headers }).kind).toBe("json");
  });

  it("previews a string body over the format cap", () => {
    expect(resolveBody({ content: big, mediaType: "text/html" }).previewed).toBe(true);
    expect(resolveBody({ content: "x".repeat(FORMAT_CAP), mediaType: "text/html" }).previewed).toBe(false);
  });

  it("previews an object body over the format cap once stringified", () => {
    expect(resolveBody({ content: { text: big }, mediaType: "application/json" }).previewed).toBe(true);
  });

  it("never previews an image, a binary body or a source body", () => {
    expect(resolveBody({ content: big, contentType: "image" }).previewed).toBe(false);
    expect(resolveBody({ content: big, contentType: "binary" }).previewed).toBe(false);
    expect(resolveBody({ source: { url: "/a" }, mediaType: "text/html" }).previewed).toBe(false);
  });

  it("treats an empty content as absent when there is a source", () => {
    const resolved = resolveBody({ content: "", source: { url: "/a" } });
    expect(resolved.fromSource).toBe(true);
    expect(resolved.kind).toBe("binary");
  });

  describe("a source", () => {
    it.each([[null], [""], [undefined]])("is absent when null, whatever the content (%j)", (content) => {
      const resolved = resolveBody({ content: content as undefined, source: null as unknown as undefined });
      expect(resolved).toEqual(resolveBody({ content: content as undefined }));
      expect(resolved.fromSource).toBe(false);
    });

    it.each([[null], [""], [undefined]])("still decides a body from a non-null source with content %j", (content) => {
      expect(resolveBody({ content: content as undefined, source: { url: "/a" } }).fromSource).toBe(true);
    });

    it("leaves a non-empty content unchanged when null", () => {
      const resolved = resolveBody({ content: "x", source: null as unknown as undefined, contentType: "text" });
      expect(resolved).toEqual(resolveBody({ content: "x", contentType: "text" }));
    });
  });

  it("does not preview a body too deeply nested to serialise", () => {
    const deep: Record<string, unknown> = {};
    let node = deep;
    for (let i = 0; i < 100000; i++) {
      const next: Record<string, unknown> = {};
      node.a = next;
      node = next;
    }
    const resolved = resolveBody({ content: deep, mediaType: "application/json" });
    expect(resolved.previewed).toBe(false);
    expect(resolved.text).toBeUndefined();
  });
});

describe("resolveBody media type and size", () => {
  const headers = [
    { name: "Content-Type", value: "text/html; charset=utf-8" },
    { name: "Content-Length", value: "9" },
  ];
  const source = { url: "/a", size: 100 };

  it.each([
    ["in memory", { content: "x" }],
    ["from a source", { source }],
  ])("takes the media type, else the Content-Type header, for a body %s", (_, body) => {
    expect(resolveBody({ ...body, mediaType: "application/pdf", headers }).mediaType).toBe("application/pdf");
    expect(resolveBody({ ...body, mediaType: " ", headers }).mediaType).toBe("text/html; charset=utf-8");
    expect(resolveBody(body).mediaType).toBeUndefined();
  });

  it("takes source.size for a source body only", () => {
    expect(resolveBody({ source, size: 5, headers }).size).toBe(100);
    expect(resolveBody({ content: "x", source, size: 5, headers }).size).toBe(5);
    expect(resolveBody({ content: "x", source, headers }).size).toBe(9);
    expect(resolveBody({ content: "x" }).size).toBeUndefined();
  });

  it("carries the source of a source body", () => {
    const resolved = resolveBody({ source });
    expect(resolved.fromSource && resolved.source).toBe(source);
  });
});
