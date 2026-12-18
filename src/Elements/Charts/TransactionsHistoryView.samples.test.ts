import { describe, expect, it } from "vitest";
import { sampleAggregate, sampleEndpointsByHealth } from "./TransactionsHistoryView.samples";

describe("sampleAggregate", () => {
  const aggregate = sampleAggregate(sampleEndpointsByHealth);

  it("adds up the requests and the errors of the endpoints", () => {
    expect(aggregate.count).toBe(3000);
    expect(aggregate.errors.count).toBe(1050);
    expect(aggregate.errors.rate).toBeCloseTo(0.35);
  });

  it("adds up the time series of the endpoints", () => {
    expect(aggregate.transactions).toEqual([
      { datetime: "2026-12-01T00:00:00.000Z", count: 3000, errors: 1050, cached: 0 },
    ]);
  });

  it("weights the means by requests, so an endpoint with no traffic weighs nothing", () => {
    expect(aggregate.meanTpdex).toBeCloseTo((92 + 70 + 100) / 3);
    expect(aggregate.meanDuration).toBe(250);
  });

  it("is empty without endpoints", () => {
    expect(sampleAggregate([])).toMatchObject({ count: 0, meanTpdex: 0, errors: { count: 0, rate: 0 } });
  });
});
