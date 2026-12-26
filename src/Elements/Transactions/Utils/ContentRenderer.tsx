import { DocumentIcon, PhotoIcon } from "@heroicons/react/24/outline";
import { CodeFormatter, type CodeLanguage } from "@msqd/lydia/Components/Formatter";
import { formatFileSize } from "@msqd/lydia/Models/Formatting";
import type { ContentSource, HttpBody } from "@msqd/lydia/Models/Http/body";
import { contentDispositionFilename } from "@msqd/lydia/Models/Http/contentDisposition";
import { dataUrlMediaType } from "@msqd/lydia/Models/Http/dataUrl";
import { downloadName } from "@msqd/lydia/Models/Http/downloadName";
import { findHeader, type HttpHeader } from "@msqd/lydia/Models/Http/headers";
import { mediaTypeEssence } from "@msqd/lydia/Models/Http/mediaType";
import { nonBlank } from "@msqd/lydia/Models/Http/nonBlank";
import type { ContentType } from "@msqd/lydia/Models/Transactions/types";
import { useMemo } from "react";
import { DownloadButton } from "../DownloadButton";
import { BodyPreview } from "./BodyPreview";
import { type ResolvedBody, useResolvedBody } from "./bodyKind";
import { ImageFrame } from "./ImageFrame";
import { SourceContent } from "./SourceContent";

export type { ContentSource };

export interface ContentRendererProps {
  /**
   * Content to render, in memory.
   *
   * @deprecated Give a `mediaType` and a `source` (for a text body in memory, the URL of a `blob:` made from it). Kept for 0.x.
   */
  content?: HttpBody | null | undefined;
  /**
   * Content type
   *
   * @deprecated Give a `mediaType`: it decides the content type. Kept for 0.x.
   */
  contentType?: ContentType | null;
  /**
   * Media type of the body, such as `application/json; charset=utf-8`; parameters are ignored.
   * It decides how the body is shown, ahead of `contentType` and of the `Content-Type` header. The header
   * decides how a `source` body is shown only when neither `mediaType` nor `contentType` is given. The media
   * type of the PDF check, of a download and of the card of a `source` body (printed without its parameters)
   * is `mediaType`, else the header; for in-memory content the header decides nothing else.
   */
  mediaType?: string | null;
  /**
   * A body kept by the consumer, used when there is no `content` (absent or an empty string). An image is drawn from the URL and any
   * other body is a file card with a download by URL. Lydia fetches nothing: the browser does, on the
   * image or on the click.
   */
  source?: ContentSource | null;
  /**
   * Size of the body in bytes, shown ahead of the `Content-Length` header; the `size` of a `source` body's
   * `source` comes first.
   */
  size?: number | null;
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
  contentType,
  mediaType,
  source,
  size,
  headers,
  maxHeight,
}: ContentRendererProps) {
  const body = useResolvedBody({ content, contentType, mediaType, source, headers, size });
  return <ResolvedContent body={body} content={content} headers={headers} maxHeight={maxHeight} />;
}

interface ResolvedContentProps extends Pick<ContentRendererProps, "content" | "headers" | "maxHeight"> {
  /** The body, as `resolveBody` decided it. */
  body: ResolvedBody;
}

/** Renders a body already resolved, so that a view that resolved it does not serialise it again. Internal. */
export function ResolvedContent({ body, content, headers, maxHeight = 384 }: ResolvedContentProps) {
  // Raw data may carry a value that is not a string or is blank: it counts as absent.
  const contentDisposition = nonBlank(findHeader(headers, "Content-Disposition"));
  const dispositionFilename = useMemo(
    () => (contentDisposition === undefined ? undefined : contentDispositionFilename(contentDisposition)),
    [contentDisposition],
  );

  const { kind: contentType, text: stringContent, mediaType: effectiveMediaType, size: bytes } = body;
  const sizeLabel = bytes === undefined ? undefined : `Size: ${formatFileSize(bytes)}`;

  if (body.fromSource) {
    return (
      <SourceContent
        kind={body.kind}
        source={body.source}
        mediaType={effectiveMediaType}
        filename={dispositionFilename}
        size={bytes}
      />
    );
  }

  if (content == null || content === "") {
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
      const imageType = (isDataUrl ? dataUrlMediaType(content) : undefined) ?? effectiveMediaType ?? "image/png";

      if (isDataUrl) {
        return (
          <ImageFrame
            src={content}
            alt="Response image"
            action={
              <DownloadButton
                data={content}
                filename={downloadName(dispositionFilename, imageType)}
                mimeType={imageType}
              />
            }
          />
        );
      } else if (isPlaceholder) {
        return (
          <div className="text-center p-8 bg-gray-50 rounded-md space-y-4">
            <PhotoIcon className="h-12 w-12 text-gray-400 mx-auto" />
            <div>
              <p className="text-sm text-gray-900 font-medium">{stringContent}</p>
              {sizeLabel && <p className="text-xs text-gray-500 mt-1">{sizeLabel}</p>}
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
              <DownloadButton
                data={content}
                filename={downloadName(dispositionFilename, "application/pdf")}
                mimeType="application/pdf"
              />
            </div>
          </div>
        );
      }

      // Generic binary content
      const filename = downloadName(dispositionFilename, effectiveMediaType);
      return (
        <div className="text-center p-8 bg-gray-50 rounded-md space-y-4">
          <DocumentIcon className="h-12 w-12 text-gray-400 mx-auto" />
          <div>
            <p className="text-sm text-gray-900 font-medium">{stringContent}</p>
            {sizeLabel && <p className="text-xs text-gray-500 mt-1">{sizeLabel}</p>}
            <p className="text-xs text-gray-500">Filename: {filename}</p>
          </div>
          <div className="flex justify-center">
            <DownloadButton data={content} filename={filename} mimeType={effectiveMediaType} />
          </div>
        </div>
      );
    }

    default:
      if (body.previewed) {
        return (
          <BodyPreview
            body={stringContent}
            filename={downloadName(dispositionFilename, effectiveMediaType ?? "text/plain")}
            mimeType={effectiveMediaType}
            maxHeight={maxHeight}
          />
        );
      }
      return <CodeFormatter language={getLanguage(contentType, content)} code={stringContent} maxHeight={maxHeight} />;
  }
}
