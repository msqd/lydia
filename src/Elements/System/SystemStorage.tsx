import { CircleStackIcon } from "@heroicons/react/24/solid";
import { Badge } from "@msqd/lydia/Components/Badges";
import { Card, StatCard } from "@msqd/lydia/Components/Cards";
import { useIsHydrated } from "@msqd/lydia/Components/Utilities/useIsHydrated";
import type { ComponentProps } from "react";
import { twMerge } from "tailwind-merge";
import { NoneRecorded, parseSampleTime, SampleAge, useClockTick } from "./SampleTime";
import { SystemEmptyState } from "./SystemEmptyState";

export interface SystemStorageProps extends ComponentProps<"div"> {
  backend: string;
  /**
   * Connection URL of the backend; wraps anywhere so it never widens the page. It renders verbatim, with any
   * password or token it carries: mask secrets (a `DATABASE_URL` password, for one) before passing it.
   */
  url: string;
  /** Number of stored items by kind, one card per entry. Empty, `null` or missing: "No stored items" shows instead. */
  counts: Record<string, number>;
  /**
   * When each count was taken, keyed like `counts`, as ISO 8601 date and time (with a zone: without one it reads as the
   * viewer's). The card shows the age of the sample, and a count of 0 reads "None recorded as of …". A time missing,
   * `null` or invalid leaves its card as without it.
   */
  sampledAt?: Record<string, string | null>;
}

export function SystemStorage({ backend, url, counts, sampledAt, className, ...props }: SystemStorageProps) {
  const entries = Object.entries(counts ?? {}).map(
    ([name, count]) => [name, count, parseSampleTime(sampledAt?.[name])] as const,
  );
  useClockTick(entries.some(([, , time]) => time));
  const isHydrated = useIsHydrated();
  // Read at each render, not stored: a time passed between two ticks is measured against the current clock.
  const now = Date.now();
  return (
    <div className={twMerge("space-y-4", className)} {...props}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Badge className="min-w-0 max-w-full break-all">{backend}</Badge>
        <code className="min-w-0 break-all font-mono text-sm text-gray-700">{url}</code>
      </div>
      {entries.length ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {entries.map(([name, count, time]) => (
            <Card key={name} className="min-w-0">
              <StatCard
                title={name}
                value={time && count === 0 ? <NoneRecorded key={`${isHydrated}`} time={time} now={now} /> : count}
                aside={time && <SampleAge key={`${isHydrated}`} time={time} now={now} />}
                className="[&_h3]:break-words"
              />
            </Card>
          ))}
        </div>
      ) : (
        <SystemEmptyState icon={CircleStackIcon}>No stored items</SystemEmptyState>
      )}
    </div>
  );
}
