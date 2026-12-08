import { ArrowDownTrayIcon } from "@heroicons/react/24/outline";
import { buttonClassName } from "@msqd/lydia/Components/Buttons/buttonClassName";
import { safeUrl } from "@msqd/lydia/Models/Http/safeUrl";
import type { ComponentProps } from "react";
import { twMerge } from "tailwind-merge";

export interface DownloadLinkProps extends Omit<ComponentProps<"a">, "href" | "download"> {
  /** Where the file is downloaded from. The browser fetches it, never lydia. */
  url: string;
  /** Name the file is saved under; the browser picks one when absent. */
  filename?: string;
}

/**
 * A download by URL, styled as a button. A URL that is not `http`, `https`, `blob` or relative
 * (`javascript:` above all) is never put in a link: a notice replaces it.
 */
export function DownloadLink({ url, filename, className, children = "Download", ...props }: DownloadLinkProps) {
  const href = safeUrl(url);
  if (href === undefined) return <p className="text-xs text-gray-500">Download unavailable: unsupported link.</p>;

  return (
    <a
      {...props}
      href={href}
      download={filename ?? ""}
      rel="noopener noreferrer"
      className={buttonClassName({ size: "sm", className: twMerge("inline-flex items-center gap-2", className) })}
    >
      <ArrowDownTrayIcon className="h-4 w-4" aria-hidden="true" />
      {children}
    </a>
  );
}
