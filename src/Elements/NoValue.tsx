import { twMerge } from "tailwind-merge";

/** A dash where there is no value to show, announced by `label`. Not part of the public surface. */
export function NoValue({ label, className }: { label: string; className?: string }) {
  return (
    <span className={twMerge("text-sm", className)} role="img" aria-label={label}>
      —
    </span>
  );
}
