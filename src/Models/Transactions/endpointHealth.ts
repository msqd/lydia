import type { HealthStatus } from "../System/types";
import type { OverviewData } from "./Overview";

/** What a card says about its endpoint: a health state, or that there is nothing to judge. */
export type EndpointHealth = HealthStatus | "no-traffic";

/** Error rates, as fractions like `errors.rate`, from which an endpoint reads degraded or unhealthy. */
export const ERROR_RATE_THRESHOLDS = { degraded: 0.01, unhealthy: 0.1 } as const;

type EndpointTraffic = Pick<OverviewData, "count" | "errors">;

const isFraction = (value: number): boolean => Number.isFinite(value) && value >= 0 && value <= 1;

/**
 * The error rate to judge and to print. Fail safe: the worse of the reported rate and the one
 * derived from the counts, and 1 when either is not a fraction, so inconsistent data never reads healthy.
 */
export const effectiveErrorRate = ({ count, errors }: EndpointTraffic): number => {
  const reported = isFraction(errors.rate) ? errors.rate : 1;
  const derived = count > 0 ? errors.count / count : 1;
  return Math.max(reported, isFraction(derived) ? derived : 1);
};

/**
 * Health comes from the error rate alone, never from the speed grade: an endpoint refusing every
 * connection fails fast and earns the best TPDEX. Without a request there is no rate to read,
 * unless errors were reported anyway: that is a fault, not silence.
 */
export const endpointHealth = (traffic: EndpointTraffic): EndpointHealth => {
  if (traffic.count === 0 && traffic.errors.count === 0) return "no-traffic";
  const rate = effectiveErrorRate(traffic);
  if (rate > ERROR_RATE_THRESHOLDS.unhealthy) return "unhealthy";
  if (rate >= ERROR_RATE_THRESHOLDS.degraded) return "degraded";
  return "healthy";
};
