import { Badge } from "@msqd/lydia/Components/Badges/Badge";
import { effectiveCacheStatus } from "@msqd/lydia/Models/Transactions/encoding";
import type { CacheStatus } from "@msqd/lydia/Models/Transactions/types";
import type { ComponentProps } from "react";
import { twMerge } from "tailwind-merge";

const display: Record<CacheStatus, { label: string; color: "success" | "default" | "warning" | "blue" }> = {
  hit: { label: "HIT", color: "success" },
  miss: { label: "MISS", color: "default" },
  stale: { label: "STALE", color: "warning" },
  bypass: { label: "BYPASS", color: "blue" },
};

export interface CacheBadgeProps extends Omit<ComponentProps<typeof Badge>, "color"> {
  /** Cache status from the server */
  cacheStatus?: CacheStatus | null;
  /** Whether the request was cached (legacy support) */
  cached?: boolean | null;
}

/**
 * CacheBadge component that displays the cache status of a request.
 * Shows different colors and labels based on cache status; nothing when the status is unknown.
 */
export function CacheBadge({ cacheStatus, cached, className, ...props }: CacheBadgeProps) {
  const status = effectiveCacheStatus({ cacheStatus, cached });

  if (status === "unknown") {
    return null;
  }

  const { label, color } = display[status];

  return (
    <Badge color={color} className={twMerge("font-mono", className)} title={`Cache ${label}`} {...props}>
      {label}
    </Badge>
  );
}
