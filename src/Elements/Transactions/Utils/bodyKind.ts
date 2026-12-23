import { FORMAT_CAP } from "@msqd/lydia/Components/Formatter/bodyLimits";
import { type ContentSource, type HttpBody, stringifyBody } from "@msqd/lydia/Models/Http/body";
import { bodySize } from "@msqd/lydia/Models/Http/bodySize";
import { findHeader, type HttpHeader } from "@msqd/lydia/Models/Http/headers";
import { mediaTypeKind } from "@msqd/lydia/Models/Http/mediaType";
import { nonBlank } from "@msqd/lydia/Models/Http/nonBlank";
import type { ContentType } from "@msqd/lydia/Models/Transactions/types";
import { useMemo } from "react";

export interface BodyInput {
  content?: HttpBody | undefined;
  /** @deprecated Give a `mediaType`. */
  contentType?: ContentType | undefined;
  /** `null` (a JSON backend's absent value) counts as absent. */
  mediaType?: string | null | undefined;
  source?: ContentSource | undefined;
  headers?: HttpHeader[] | undefined;
  /** Size the message states, in bytes. */
  size?: number | undefined;
}

interface Resolved {
  /** `mediaType`, else the `Content-Type` header. */
  mediaType: string | undefined;
  /** `source.size` (`source` body only), else the message size, else `Content-Length`; `undefined` when unknown. */
  size: number | undefined;
}

interface SourceBody extends Resolved {
  fromSource: true;
  source: ContentSource;
  kind: ContentType;
  text: "";
  previewed: false;
}

interface MemoryBody extends Resolved {
  fromSource: false;
  /** How the body is shown. Open (`undefined`) with neither `mediaType` nor `contentType`. */
  kind: ContentType | undefined;
  /** Text of the content; `undefined` when it is nested too deeply to serialise. */
  text: string | undefined;
  /** Whether the body is code too large to format, shown as a preview. */
  previewed: boolean;
}

export type ResolvedBody = SourceBody | MemoryBody;

/**
 * The one rule deciding the kind, media type and size of a body and whether it is previewed, shared by every view
 * of a body.
 *
 * `mediaType` decides the kind, else `contentType`. A `source` body, shown when there is no in-memory
 * content, falls back on the `Content-Type` header, then on binary.
 */
export function resolveBody({ content, contentType, mediaType, source, headers, size }: BodyInput): ResolvedBody {
  // A raw JSON backend may send anything: a `null` content or source, a media type that is not a string or is blank
  // counts as absent.
  const declared = nonBlank(mediaType);
  const kind = declared === undefined ? contentType : mediaTypeKind(declared);
  const effectiveMediaType = declared ?? nonBlank(findHeader(headers, "Content-Type"));
  const messageSize = bodySize(size, findHeader(headers, "Content-Length"));

  if (source != null && (content == null || content === "")) {
    return {
      kind: kind ?? (effectiveMediaType === undefined ? "binary" : mediaTypeKind(effectiveMediaType)),
      mediaType: effectiveMediaType,
      size: bodySize(source.size, undefined) ?? messageSize,
      fromSource: true,
      source,
      text: "",
      previewed: false,
    };
  }

  let text: string | undefined = "";
  if (content != null) {
    try {
      text = stringifyBody(content);
    } catch {
      // A document nested too deeply to serialise.
      text = undefined;
    }
  }

  return {
    kind,
    mediaType: effectiveMediaType,
    size: messageSize,
    fromSource: false,
    text,
    previewed: text !== undefined && kind !== "image" && kind !== "binary" && text.length > FORMAT_CAP,
  };
}

/** `resolveBody`, recomputed only when a field of the body changes, so a body is serialised once. */
export function useResolvedBody({ content, contentType, mediaType, source, headers, size }: BodyInput): ResolvedBody {
  return useMemo(
    () => resolveBody({ content, contentType, mediaType, source, headers, size }),
    [content, contentType, mediaType, source, headers, size],
  );
}
