import { DocumentIcon, PhotoIcon } from "@heroicons/react/24/outline";
import { CodeFormatter, type CodeLanguage } from "@msqd/lydia/Components/Formatter";
import { FORMAT_CAP } from "@msqd/lydia/Components/Formatter/bodyLimits";
import { type HttpBody, stringifyBody } from "@msqd/lydia/Models/Http/body";
import { contentDispositionFilename } from "@msqd/lydia/Models/Http/contentDisposition";
import { findHeader, type HttpHeader } from "@msqd/lydia/Models/Http/headers";
import { mediaTypeEssence, mediaTypeKind } from "@msqd/lydia/Models/Http/mediaType";
import type { ContentType } from "@msqd/lydia/Models/Transactions/types";
import { useMemo } from "react";
import { DownloadButton } from "../Components/DownloadButton";
import { BodyPreview } from "./BodyPreview";
import { ImageFrame } from "./ImageFrame";
import { type ContentSource, SourceContent } from "./SourceContent";

export type { ContentSource } from "./SourceContent";

export interface ContentRendererProps {
  /**
   * Content to render, in memory.
   *
   * @deprecated Give a `mediaType` and, for a body kept elsewhere, a `source`. Kept for 0.x.
   */
  content?: HttpBody | undefined;
  /**
   * Content type
   *
   * @deprecated Give a `mediaType`: it decides the content type. Kept for 0.x.
   */
  contentType?: ContentType;
  /**
   * Media type of the body, such as `application/json; charset=utf-8`; parameters are ignored.
   * It decides how the body is shown, ahead of `contentType` and of the `Content-Type` header. The header
   * decides how a `source` body is shown only when neither `mediaType` nor `contentType` is given. The media
   * type of the PDF check, of a download and of the card of a `source` body (printed without its parameters)
   * is `mediaType`, else the header; for in-memory content the header decides nothing else.
   */
  mediaType?: string;
  /**
   * A body kept by the consumer, used when there is no `content` (absent or an empty string). An image is drawn from the URL and any
   * other body is a file card with a download by URL. Lydia fetches nothing: the browser does, on the
   * image or on the click.
   */
  source?: ContentSource;
  /**
   * Headers associated with the content, looked up by name rather than displayed.
   */
  headers?: HttpHeader[];
  /**
   * Maximum height for code formatter
   */
  maxHeight?: number;
}

const PDF_DATA_URL = /^data:application\/pdf(;[^,]*)?,/i;

const isPdfMediaType = (mediaType: string | undefined) =>
  mediaType !== undefined && mediaTypeEssence(mediaType) === "application/pdf";

/** Whether the body is code too large to format, which is shown as a preview. */
export function isPreviewedBody(content: HttpBody | undefined, contentType: ContentType | undefined): boolean {
  return (
    typeof content === "string" && contentType !== "image" && contentType !== "binary" && content.length > FORMAT_CAP
  );
}

// Map content types to supported CodeLanguage types
function getLanguage(type: ContentType | undefined, content: HttpBody): CodeLanguage {
  switch (type) {
    case "json":
      return "json";
    case "xml":
    case "html":
      return "html"; // HTML is the closest to XML
    case "text":
      return "text";
    default:
      return typeof content === "string" ? "text" : "json";
  }
}

/**
 * Utility component that renders different content types appropriately
 * Supports JSON, XML, HTML, text, images, and binary content
 */
export function ContentRenderer({
  content,
  contentType: legacyContentType,
  mediaType,
  source,
  headers,
  maxHeight = 384,
}: ContentRendererProps) {
  const contentDisposition = findHeader(headers, "Content-Disposition");
  const dispositionFilename = useMemo(
    () => (contentDisposition === undefined ? undefined : contentDispositionFilename(contentDisposition)),
    [contentDisposition],
  );
  const filename = dispositionFilename ?? "file.bin";

  const stringContent = useMemo(() => {
    if (content === undefined) return "";
    try {
      return stringifyBody(content);
    } catch {
      // A document nested too deeply to serialise.
      return undefined;
    }
  }, [content]);

  const contentTypeHeader = findHeader(headers, "Content-Type");
  const contentLength = findHeader(headers, "Content-Length");
  const effectiveMediaType = mediaType ?? contentTypeHeader;
  const contentType: ContentType | undefined = mediaType === undefined ? legacyContentType : mediaTypeKind(mediaType);

  if (source !== undefined && (content === undefined || content === "")) {
    return (
      <SourceContent
        kind={contentType ?? (effectiveMediaType === undefined ? "binary" : mediaTypeKind(effectiveMediaType))}
        source={source}
        mediaType={effectiveMediaType}
        filename={dispositionFilename}
      />
    );
  }

  if (content === undefined || content === "") {
    return <p className="text-sm text-gray-500">Empty body</p>;
  }

  if (stringContent === undefined) {
    return (
      <p role="alert" className="text-sm text-red-600">
        This body cannot be displayed: it is nested too deeply.
      </p>
    );
  }

  switch (contentType) {
    case "image": {
      // Determine if it's a data URL or just a placeholder
      const isDataUrl = typeof content === "string" && content.startsWith("data:image");
      const isPlaceholder = typeof content === "string" && content.includes("[Binary");

      if (isDataUrl) {
        return (
          <ImageFrame
            src={content}
            alt="Response image"
            action={<DownloadButton data={content} filename="image.png" mimeType={effectiveMediaType || "image/png"} />}
          />
        );
      } else if (isPlaceholder) {
        return (
          <div className="text-center p-8 bg-gray-50 rounded-md space-y-4">
            <PhotoIcon className="h-12 w-12 text-gray-400 mx-auto" />
            <div>
              <p className="text-sm text-gray-900 font-medium">{stringContent}</p>
              {contentLength && <p className="text-xs text-gray-500 mt-1">Size: {contentLength} bytes</p>}
            </div>
          </div>
        );
      }

      // Fallback for other image content
      return (
        <div className="text-center p-4 bg-gray-50 rounded-md">
          <span className="text-sm text-gray-500">Image content</span>
        </div>
      );
    }

    case "binary": {
      if (isPdfMediaType(effectiveMediaType) && typeof content === "string" && PDF_DATA_URL.test(content)) {
        return (
          <div className="space-y-4">
            <div className="bg-gray-50 rounded-md p-4">
              {/* Chrome refuses PDFs in sandboxed frames, so the frame can only drop the referrer. */}
              <iframe
                src={content}
                title="PDF Preview"
                referrerPolicy="no-referrer"
                className="w-full h-96 border border-gray-300 rounded"
              />
            </div>
            <div className="flex justify-center">
              <DownloadButton data={content} filename={filename} mimeType="application/pdf" />
            </div>
          </div>
        );
      }

      // Generic binary content
      return (
        <div className="text-center p-8 bg-gray-50 rounded-md space-y-4">
          <DocumentIcon className="h-12 w-12 text-gray-400 mx-auto" />
          <div>
            <p className="text-sm text-gray-900 font-medium">{stringContent}</p>
            {contentLength && <p className="text-xs text-gray-500 mt-1">Size: {contentLength} bytes</p>}
            <p className="text-xs text-gray-500">Filename: {filename}</p>
          </div>
          <div className="flex justify-center">
            <DownloadButton data={content} filename={filename} mimeType={effectiveMediaType} />
          </div>
        </div>
      );
    }

    default:
      if (isPreviewedBody(stringContent, contentType)) {
        return (
          <BodyPreview
            body={stringContent}
            filename={dispositionFilename ?? "body.txt"}
            mimeType={effectiveMediaType}
            maxHeight={maxHeight}
          />
        );
      }
      return <CodeFormatter language={getLanguage(contentType, content)} code={stringContent} maxHeight={maxHeight} />;
  }
}
