import { Badge } from "@msqd/lydia/Components/Badges";
import { Card, StatCard } from "@msqd/lydia/Components/Cards";
import type { ComponentProps } from "react";
import { twMerge } from "tailwind-merge";

export interface SystemStorageProps extends ComponentProps<"div"> {
  backend: string;
  /**
   * Connection URL of the backend; wraps anywhere so it never widens the page. It renders verbatim, with any
   * password or token it carries: mask secrets (a `DATABASE_URL` password, for one) before passing it.
   */
  url: string;
  /** Number of stored items by kind, one card per entry. */
  counts: Record<string, number>;
}

export function SystemStorage({ backend, url, counts, className, ...props }: SystemStorageProps) {
  return (
    <div className={twMerge("space-y-4", className)} {...props}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Badge className="min-w-0 max-w-full break-all">{backend}</Badge>
        <code className="min-w-0 break-all font-mono text-sm text-gray-700">{url}</code>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Object.entries(counts).map(([name, count]) => (
          <Card key={name} className="min-w-0">
            <StatCard title={name} value={count} className="[&_h3]:break-words" />
          </Card>
        ))}
      </div>
    </div>
  );
}
