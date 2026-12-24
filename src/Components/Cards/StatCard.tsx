import { formatPercent } from "@msqd/lydia/Models/Formatting";
import type { ComponentProps, ReactNode } from "react";
import { twMerge } from "tailwind-merge";

export interface StatCardProps extends ComponentProps<"div"> {
  title: string;
  value: ReactNode;
  unit?: string;
  icon?: ReactNode;
  /** Shown at the end of the title's line, after the icon, and under the title when they do not fit side by side. */
  aside?: ReactNode;
  trend?: {
    value: number;
    direction: "up" | "down" | "neutral";
    label?: string;
  };
  className?: string;
}

export function StatCard({ title, value, unit, icon, aside, trend, className, ...props }: StatCardProps) {
  // Determine trend color
  const trendColor = trend
    ? trend.direction === "up"
      ? "text-success-700"
      : trend.direction === "down"
        ? "text-danger-700"
        : "text-gray-500"
    : "";

  const trendIcon = trend ? (trend.direction === "up" ? "↑" : trend.direction === "down" ? "↓" : "→") : null;

  // `0` is content, as for `value`; a boolean or "" is not.
  const hasAside = aside === 0 || (aside !== true && Boolean(aside));
  const iconElement = icon && <div className="text-gray-400">{icon}</div>;

  return (
    <div className={twMerge("flex flex-col", className)} {...props}>
      <div className={twMerge("flex items-center justify-between", hasAside ? "flex-wrap items-start gap-x-2" : "")}>
        <h3 className={twMerge("text-sm font-medium text-gray-500", hasAside ? "min-w-0" : "")}>{title}</h3>
        {hasAside ? (
          <div className="ml-auto flex items-center gap-2">
            {iconElement}
            <div>{aside}</div>
          </div>
        ) : (
          iconElement
        )}
      </div>
      <div className="mt-1 flex items-baseline">
        <div className="text-2xl font-semibold text-gray-900">{value}</div>
        {unit && <div className="ml-1 text-sm font-medium text-gray-500">{unit}</div>}
      </div>
      {trend && (
        <div className="mt-2">
          <span className={`text-sm ${trendColor} flex items-center`}>
            <span className="mr-1">{trendIcon}</span>
            <span className={`font-medium ${trendColor}`}>{formatPercent(trend.value / 100)}</span>
            {trend.label && <span className="ml-1 text-gray-500">{trend.label}</span>}
          </span>
        </div>
      )}
    </div>
  );
}
