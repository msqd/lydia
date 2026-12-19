import type { ComponentType, ReactNode, SVGProps } from "react";

export interface SystemEmptyStateProps {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  children: ReactNode;
}

/** A small muted icon above a centred muted sentence: what a System view shows when it has nothing to list. */
export function SystemEmptyState({ icon: Icon, children }: SystemEmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 py-10 text-center text-gray-500">
      <Icon aria-hidden="true" className="size-12 text-gray-400" />
      <p>{children}</p>
    </div>
  );
}
