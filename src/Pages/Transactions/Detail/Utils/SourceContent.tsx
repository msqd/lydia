import { DocumentIcon } from "@heroicons/react/24/outline";
import { formatFileSize } from "@msqd/lydia/Components/Formatter/PerformanceMetrics";
import { mediaTypeEssence } from "@msqd/lydia/Models/Http/mediaType";
import type { MediaTypeKind } from "@msqd/lydia/Models/Http/mediaType";
import { safeUrl } from "@msqd/lydia/Models/Http/safeUrl";
import { DownloadLink } from "../Components/DownloadLink";
import { ImageFrame } from "./ImageFrame";

/** A body kept by the consumer, which lydia links to and never fetches. */
export interface ContentSource {
  /** Where the body is served from. */
  url: string;
  /** Size of the body in bytes. */
  size?: number;
}

export interface SourceContentProps {
  /** How the body is shown. */
  kind: MediaTypeKind;
  source: ContentSource;
  /** Media type of the body, shown as given less its parameters. */
  mediaType?: string;
  /** Name the body is saved under. */
  filename?: string;
}

const sizeLabel = (size: number | undefined) =>
  size !== undefined && Number.isSafeInteger(size) && size >= 0 ? formatFileSize(size) : "size unknown";

/**
 * A body shown from its URL. An image is drawn by the browser from the URL; anything else is a file card
 * with a download, because showing the text of a body would take a request this library never makes.
 */
export function SourceContent({ kind, source, mediaType, filename }: SourceContentProps) {
  const url = safeUrl(source.url);

  if (kind === "image" && url !== undefined) {
    return (
      <ImageFrame
        src={url}
        alt={filename ?? "Response image"}
        action={<DownloadLink url={url} filename={filename} />}
      />
    );
  }

  const title = filename ?? (kind === "binary" ? "Binary content, not shown." : "Content not shown.");
  const type = mediaType === undefined ? "unknown type" : mediaTypeEssence(mediaType);

  return (
    <div className="flex flex-col items-center gap-2 rounded-md border border-dashed border-gray-300 bg-gray-50 p-6 text-center">
      <DocumentIcon className="h-10 w-10 text-gray-400" aria-hidden="true" />
      <p className="max-w-full break-all text-sm font-medium text-gray-900">{title}</p>
      <p className="text-xs text-gray-500">{`${type} · ${sizeLabel(source.size)}`}</p>
      <DownloadLink url={source.url} filename={filename} />
    </div>
  );
}
