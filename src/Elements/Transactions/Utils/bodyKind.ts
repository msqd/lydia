import { FORMAT_CAP } from "@msqd/lydia/Components/Formatter/bodyLimits";
import { type ContentSource, type HttpBody, stringifyBody } from "@msqd/lydia/Models/Http/body";
import { findHeader, type HttpHeader } from "@msqd/lydia/Models/Http/headers";
import { mediaTypeKind } from "@msqd/lydia/Models/Http/mediaType";
import type { ContentType } from "@msqd/lydia/Models/Transactions/types";

export interface BodyInput {
  content?: HttpBody | undefined;
  /** @deprecated Give a `mediaType`. */
  contentType?: ContentType | undefined;
  /** `null` (a JSON backend's absent value) counts as absent. */
  mediaType?: string | null | undefined;
  source?: ContentSource | undefined;
  headers?: HttpHeader[] | undefined;
}

export interface ResolvedBody {
  /**
   * How the body is shown. Open (`undefined`) for in-memory content with neither `mediaType` nor
   * `contentType`; a `source` body always has one.
   */
  kind: ContentType | undefined;
  /** Whether the body is shown from its `source`, there being no in-memory content. */
  fromSource: boolean;
  /** Text of the in-memory content; `undefined` when it is nested too deeply to serialise. */
  text: string | undefined;
  /** Whether the in-memory body is code too large to format, shown as a preview. */
  previewed: boolean;
}

/**
 * The one rule deciding the kind of a body and whether it is previewed, shared by every view of a body.
 *
 * `mediaType` decides the kind, else `contentType`. A `source` body, shown when there is no in-memory
 * content, falls back on the `Content-Type` header, then on binary.
 */
export function resolveBody({ content, contentType, mediaType, source, headers }: BodyInput): ResolvedBody {
  // A raw JSON backend may send anything: a value that is not a string counts as absent.
  const declared = typeof mediaType === "string" ? mediaType : undefined;
  const kind = declared === undefined ? contentType : mediaTypeKind(declared);

  if (source !== undefined && (content === undefined || content === "")) {
    const header: unknown = findHeader(headers, "Content-Type");
    const effectiveMediaType = declared ?? (typeof header === "string" ? header : undefined);
    return {
      kind: kind ?? (effectiveMediaType === undefined ? "binary" : mediaTypeKind(effectiveMediaType)),
      fromSource: true,
      text: "",
      previewed: false,
    };
  }

  let text: string | undefined = "";
  if (content !== undefined) {
    try {
      text = stringifyBody(content);
    } catch {
      // A document nested too deeply to serialise.
      text = undefined;
    }
  }

  return {
    kind,
    fromSource: false,
    text,
    previewed: text !== undefined && kind !== "image" && kind !== "binary" && text.length > FORMAT_CAP,
  };
}
