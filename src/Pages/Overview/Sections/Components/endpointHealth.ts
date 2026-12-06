import type { OverviewData } from "@msqd/lydia/Models";
import type { HealthStatus } from "@msqd/lydia/Models/System";

/** What a card says about its endpoint: a health state, or that there is nothing to judge. */
export type EndpointHealth = HealthStatus | "no-traffic";

/** Error rates, as fractions like `errors.rate`, from which an endpoint reads degraded or unhealthy. */
export const ERROR_RATE_THRESHOLDS = { degraded: 0.01, unhealthy: 0.1 } as const;

/**
 * Health comes from the error rate alone, never from the speed grade: an endpoint refusing every
 * connection fails fast and earns the best TPDEX. Without a request there is no rate to read.
 */
export const endpointHealth = ({ count, errors }: Pick<OverviewData, "count" | "errors">): EndpointHealth => {
  if (count === 0) return "no-traffic";
  if (errors.rate > ERROR_RATE_THRESHOLDS.unhealthy) return "unhealthy";
  if (errors.rate >= ERROR_RATE_THRESHOLDS.degraded) return "degraded";
  return "healthy";
};
