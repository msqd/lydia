import { describe, expect, it } from "vitest";
import { ERROR_RATE_THRESHOLDS, effectiveErrorRate, endpointHealth } from "./endpointHealth";

const traffic = (count: number, errorCount: number, rate: number) => ({ count, errors: { count: errorCount, rate } });

describe("endpointHealth", () => {
  it.each([
    [0, 0, 0, "no-traffic"],
    [1000, 0, 0, "healthy"],
    [10000, 99, 0.0099, "healthy"],
    [1000, 10, 0.01, "degraded"],
    [1000, 100, 0.1, "degraded"],
    [10000, 1001, 0.1001, "unhealthy"],
    [1000, 1000, 1, "unhealthy"],
  ] as const)("reads %i requests, %i errors, rate %f as %s", (count, errorCount, rate, expected) => {
    expect(endpointHealth(traffic(count, errorCount, rate))).toBe(expected);
  });

  it.each([
    ["NaN", Number.NaN],
    ["negative", -0.5],
    ["above 1", 1.5],
    ["infinite", Number.POSITIVE_INFINITY],
  ])("never reads a %s error rate as healthy", (_name, rate) => {
    expect(endpointHealth(traffic(1000, 0, rate))).toBe("unhealthy");
  });

  it("derives the rate from the counts when the reported rate understates them", () => {
    expect(endpointHealth(traffic(1000, 1000, 0))).toBe("unhealthy");
    expect(endpointHealth(traffic(1000, 50, 0))).toBe("degraded");
  });

  it.each([
    ["more errors than requests", traffic(10, 20, 0)],
    ["a negative error count", traffic(1000, -5, 0)],
    ["a NaN error count", traffic(1000, Number.NaN, 0)],
    ["a NaN request count", traffic(Number.NaN, 0, 0)],
    ["a negative request count", traffic(-1, 0, 0)],
  ])("never reads %s as healthy", (_name, data) => {
    expect(endpointHealth(data)).toBe("unhealthy");
  });

  it("does not call errors without requests no traffic", () => {
    expect(endpointHealth(traffic(0, 3, 0))).toBe("unhealthy");
  });

  it("does not call a reported rate without requests no traffic", () => {
    expect(endpointHealth(traffic(0, 0, 0.5))).toBe("unhealthy");
    expect(endpointHealth(traffic(0, 0, Number.NaN))).toBe("unhealthy");
  });

  it.each([
    ["an infinite request count", traffic(Number.POSITIVE_INFINITY, 5, 0)],
    ["an infinite error count", traffic(1000, Number.POSITIVE_INFINITY, 0)],
  ])("never reads %s as healthy", (_name, data) => {
    expect(endpointHealth(data)).toBe("unhealthy");
  });

  it("is not tipped by float noise at the thresholds", () => {
    expect(endpointHealth(traffic(1000, 100, 0.1 + 0.2 - 0.2))).toBe("degraded");
    expect(endpointHealth(traffic(1000, 10, 0.11 - 0.1))).toBe("degraded");
  });

  it("keeps the thresholds in one constant, as fractions", () => {
    expect(ERROR_RATE_THRESHOLDS).toEqual({ degraded: 0.01, unhealthy: 0.1 });
  });
});

describe("effectiveErrorRate", () => {
  it("is the reported rate when the counts agree", () => {
    expect(effectiveErrorRate(traffic(1000, 50, 0.05))).toBe(0.05);
  });

  it("snaps float noise, so the badge and the figure read the same number", () => {
    expect(effectiveErrorRate(traffic(1000, 100, 0.1 + 0.2 - 0.2))).toBe(0.1);
    expect(effectiveErrorRate(traffic(1000, 10, 0.11 - 0.1))).toBe(0.01);
  });

  it("is the worse of the reported and the derived rate", () => {
    expect(effectiveErrorRate(traffic(1000, 50, 0.2))).toBe(0.2);
    expect(effectiveErrorRate(traffic(1000, 300, 0.1))).toBe(0.3);
  });
});
