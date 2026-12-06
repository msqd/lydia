import type { ComponentProps } from "react";
import { twMerge } from "tailwind-merge";

export interface SystemDependency {
  name: string;
  version: string;
}

export interface SystemDependenciesProps extends ComponentProps<"ul"> {
  /** Packages in any order; the list is sorted by name here. */
  dependencies: SystemDependency[];
}

const byName = (a: SystemDependency, b: SystemDependency) => a.name.localeCompare(b.name, "en");

/** Two columns on large screens, one below; columns flow top to bottom so the sort reads down. */
export function SystemDependencies({ dependencies, className, ...props }: SystemDependenciesProps) {
  return (
    <ul className={twMerge("columns-1 gap-x-8 lg:columns-2", className)} {...props}>
      {[...dependencies].sort(byName).map(({ name, version }) => (
        <li
          key={name}
          className="flex break-inside-avoid items-baseline justify-between gap-4 border-b border-gray-100 py-2 text-sm"
        >
          <span className="min-w-0 break-all font-medium text-gray-900">{name}</span>
          <span className="shrink-0 font-mono text-gray-500">{version}</span>
        </li>
      ))}
    </ul>
  );
}
