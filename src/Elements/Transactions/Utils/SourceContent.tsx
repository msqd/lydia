import { DocumentIcon } from "@heroicons/react/24/outline";
import { formatFileSize } from "@msqd/lydia/Models/Formatting";
import type { ContentSource } from "@msqd/lydia/Models/Http/body";
import { bodySize } from "@msqd/lydia/Models/Http/bodySize";
import { downloadName } from "@msqd/lydia/Models/Http/downloadName";
import type { MediaTypeKind } from "@msqd/lydia/Models/Http/mediaType";
import { mediaTypeEssence } from "@msqd/lydia/Models/Http/mediaType";
import { safeUrl } from "@msqd/lydia/Models/Http/safeUrl";
import { DownloadLink } from "../DownloadLink";
import { ImageFrame } from "./ImageFrame";

export type { ContentSource };

export interface SourceContentProps {
  /** How the body is shown. */
  kind: MediaTypeKind;
  source: ContentSource;
  /** Media type of the body, shown as given less its parameters. */
  mediaType?: string;
  /** Name the body is saved under. */
  filename?: string;
  /** Size of the body in bytes, when the source does not give its own. */
  size?: number;
}

/**
 * A body shown from its URL. An image is drawn by the browser from the URL; anything else is a file card
 * with a download, because showing the text of a body would take a request this library never makes.
 */
export function SourceContent({ kind, source, mediaType, filename, size }: SourceContentProps) {
  const url = safeUrl(source.url);
  const name = downloadName(filename, mediaType);
  const bytes = bodySize(source.size, undefined) ?? size;

  if (kind === "image" && url !== undefined) {
    return (
      <ImageFrame src={url} alt={filename ?? "Response image"} action={<DownloadLink url={url} filename={name} />} />
    );
  }

  const title = filename ?? (kind === "binary" ? "Binary content, not shown." : "Content not shown.");
  const type = mediaType === undefined ? "unknown type" : mediaTypeEssence(mediaType);

  return (
    <div className="flex flex-col items-center gap-2 rounded-md border border-dashed border-gray-300 bg-gray-50 p-6 text-center">
      <DocumentIcon className="h-10 w-10 text-gray-400" aria-hidden="true" />
      <p className="max-w-full break-all text-sm font-medium text-gray-900">{title}</p>
      <p className="text-xs text-gray-500">{`${type} · ${bytes === undefined ? "size unknown" : formatFileSize(bytes)}`}</p>
      <DownloadLink url={source.url} filename={name} />
    </div>
  );
}
