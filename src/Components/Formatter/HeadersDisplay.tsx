import { diffHeaders, type HeaderDiffStatus } from "@msqd/lydia/Models/Http/diffHeaders";
import type { HttpHeader } from "@msqd/lydia/Models/Http/headers";
import type { ComponentProps } from "react";
import { twMerge } from "tailwind-merge";

export type { HttpHeader };

export interface HeadersDisplayProps extends ComponentProps<"div"> {
  /**
   * Rendered in the order given, one row per occurrence. Never sorted, grouped or deduplicated; in
   * diff mode (`baseline`), removed rows are interleaved among them.
   */
  headers: HttpHeader[];
  /**
   * Switches to diff mode: `headers` are compared to this list, name by name (case-insensitive), and
   * each row is marked unchanged, removed (`-`) or added (`+`). Omit it for the plain list.
   */
  baseline?: HttpHeader[];
  className?: string;
}

const MARKERS: Record<Exclude<HeaderDiffStatus, "unchanged">, { symbol: string; label: string; row: string }> = {
  removed: { symbol: "-", label: "removed", row: "bg-danger-50" },
  added: { symbol: "+", label: "added", row: "bg-success-50" },
};

export function HeadersDisplay({ headers, baseline, className, ...props }: HeadersDisplayProps) {
  const rows = baseline
    ? diffHeaders(headers, baseline)
    : headers.map((header) => ({ ...header, status: "unchanged" as const }));

  if (rows.length === 0) {
    return (
      <div className={twMerge("text-gray-500 text-xs italic", className)} {...props}>
        No headers
      </div>
    );
  }

  return (
    <div className={twMerge("font-mono text-xs", className)} {...props}>
      {rows.map(({ name, value, status }, index) => {
        const marker = status === "unchanged" ? undefined : MARKERS[status];
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: position is the only stable identity, the same name may legitimately appear many times
          <div key={`${index}-${name}`} className={twMerge("flex", marker?.row)}>
            {baseline &&
              (marker ? (
                <span role="img" aria-label={marker.label} className="w-4 shrink-0 text-center">
                  {marker.symbol}
                </span>
              ) : (
                <span className="w-4 shrink-0 text-center" />
              ))}
            <span className="text-gray-600 mr-2">{name}:</span>
            <span className="text-gray-900 break-all">{value}</span>
          </div>
        );
      })}
    </div>
  );
}
