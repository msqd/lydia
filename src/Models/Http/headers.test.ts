import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { NOT_SHIPPED } from "../../../scripts/not-shipped";
import { findHeader, type HttpHeader } from "./headers";

const headers: HttpHeader[] = [
  { name: "Content-Type", value: "application/pdf" },
  { name: "set-cookie", value: "session=abc" },
  { name: "Set-Cookie", value: "theme=dark" },
  { name: "Content-Length", value: "2048" },
];

describe("findHeader", () => {
  it("does not match the Kelvin sign against k", () => {
    expect(findHeader([{ name: "x-\u212A", value: "1" }], "x-k")).toBeUndefined();
  });

  it("finds a header by exact name", () => {
    expect(findHeader(headers, "Content-Length")).toBe("2048");
  });

  it("matches case-insensitively, as HTTP names are", () => {
    expect(findHeader(headers, "content-type")).toBe("application/pdf");
    expect(findHeader(headers, "CONTENT-TYPE")).toBe("application/pdf");
  });

  it("returns the first occurrence when a name repeats", () => {
    expect(findHeader(headers, "Set-Cookie")).toBe("session=abc");
  });

  it("returns undefined when the header is absent", () => {
    expect(findHeader(headers, "Authorization")).toBeUndefined();
  });

  it("returns undefined for no headers at all", () => {
    expect(findHeader([], "Content-Type")).toBeUndefined();
    expect(findHeader(undefined, "Content-Type")).toBeUndefined();
  });

  it.each([null, {}, { name: 42, value: "x" }])("skips an entry that is %j", (entry) => {
    const raw = [entry, ...headers] as unknown as HttpHeader[];
    expect(findHeader(raw, "Content-Type")).toBe("application/pdf");
    expect(findHeader(raw, "Authorization")).toBeUndefined();
  });

  it.each([null, {}, "Content-Type", 42])("reads headers that are %j as empty", (raw) => {
    expect(findHeader(raw as unknown as HttpHeader[], "Content-Type")).toBeUndefined();
  });
});

const srcPath = resolve(__dirname, "../..");

function sourceFiles(dir: string): string[] {
  return (readdirSync(dir, { recursive: true }) as string[])
    .filter((file) => /\.tsx?$/.test(file) && !NOT_SHIPPED.test(file))
    .map((file) => join(dir, file));
}

/** A `headers` property typed as a map: `Record<string, ...>` or a bare index signature. */
const HEADERS_AS_MAP = /\bheaders\??\s*:\s*(Record<\s*string|\{\s*\[\s*\w+\s*:\s*string\s*\])/;

/**
 * The headers rule, in one place so it cannot be reopened quietly.
 *
 * HTTP allows a header name to repeat, and `set-cookie` routinely does. A map collapses those
 * repeats and loses arrival order, so a type that models headers as a map cannot represent a real
 * response. Lookup by name is a different question and belongs in `findHeader`, which normalises
 * case precisely because it is answering about meaning rather than recording what arrived.
 */
describe("header modelling", () => {
  it("models headers as a sequence everywhere, never as a map", () => {
    const offenders = sourceFiles(srcPath)
      .filter((file) => HEADERS_AS_MAP.test(readFileSync(file, "utf-8")))
      .map((file) => relative(srcPath, file));

    expect(offenders).toEqual([]);
  });
});

describe("findHeader with a value that cannot be read", () => {
  it("reads a header whose value getter throws as absent", () => {
    const entry = {
      name: "Content-Type",
      get value(): string {
        throw new Error("value");
      },
    };
    expect(findHeader([entry], "content-type")).toBeUndefined();
  });
});
