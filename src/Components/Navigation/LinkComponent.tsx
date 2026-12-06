import type { ComponentProps, ComponentType } from "react";

/**
 * Component rendering a navigation link. It must spread its props (`className`, `onClick`,
 * and the attributes the parent injects) on the element it renders.
 */
export type LinkComponentType = ComponentType<ComponentProps<"a"> & { href: string }>;

export const DefaultLink: LinkComponentType = (props) => <a {...props} />;
