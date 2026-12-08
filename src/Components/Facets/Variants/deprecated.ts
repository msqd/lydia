import type { PerformanceFacetProps as ElementsPerformanceFacetProps } from "@msqd/lydia/Elements/Facets";
import { PerformanceFacet as ElementsPerformanceFacet } from "@msqd/lydia/Elements/Facets";

/*
 * Old home of the performance facet, kept until 1.0. The layer guard exempts this file by path
 * (src/layers.test.ts): remove both at 1.0.
 */

/** @deprecated Import from `@msqd/lydia/Elements/Facets` (or the package root) instead. */
export const PerformanceFacet = ElementsPerformanceFacet;
/** @deprecated Import from `@msqd/lydia/Elements/Facets` (or the package root) instead. */
export type PerformanceFacetProps = ElementsPerformanceFacetProps;
