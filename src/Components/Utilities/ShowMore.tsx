import { Button } from "@msqd/lydia/Components/Buttons";
import { formatCount } from "@msqd/lydia/Models/Formatting";
import type { ComponentProps } from "react";

export interface ShowMoreProps extends ComponentProps<"div"> {
  /** Items drawn. */
  shown: number;
  /** Items there are. */
  total: number;
  /** Items one click adds, at most. */
  batch: number;
  onShowMore: () => void;
  /** What the items belong to, ending the button's accessible name where a page holds several of these. */
  context?: string;
}

/**
 * "Show N more" beside "N of M shown", under a list drawn in batches. The button leaves once everything is shown; the
 * count stays, and is announced when it changes. The caller moves the focus to the first item added.
 */
export function ShowMore({ shown, total, batch, onShowMore, context, className, ...props }: ShowMoreProps) {
  const remaining = total - shown;
  const next = formatCount(Math.min(batch, remaining));

  return (
    <div className={[className, "flex items-center gap-2 font-sans"].filter(Boolean).join(" ")} {...props}>
      {remaining > 0 && (
        <Button
          variant="secondary"
          size="xs"
          aria-label={`Show ${next} more (${formatCount(remaining)} remaining)${context ? ` in ${context}` : ""}`}
          onClick={onShowMore}
        >
          Show {next} more
        </Button>
      )}
      <span className="text-xs text-gray-500" aria-live="polite">
        {formatCount(Math.min(shown, total))} of {formatCount(total)} shown
      </span>
    </div>
  );
}
