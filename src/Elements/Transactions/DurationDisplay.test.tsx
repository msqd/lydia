import { formatDuration } from "@msqd/lydia/Models/Formatting";
import type { Transaction } from "@msqd/lydia/Models/Transactions/types";
import { NOT_NUMBERS } from "@msqd/lydia/oddFields.test-utils";
import { describe, expect, it, vi } from "vitest";
import { customRender, screen } from "@/Components/Utilities/Testing";

// Testing Library matches the rendered text with its no-break spaces collapsed to plain spaces.
const shown = (milliseconds: number): string => formatDuration(milliseconds).replace(/\u00a0/g, " ");

import { DurationDisplay } from "./DurationDisplay";

// The assertions read formatted text: pin its locale, whatever the machine's.
vi.mock("@msqd/lydia/Models/Formatting", async (importOriginal) => {
  const { pinFormattingLocale } = await import("@msqd/lydia/Models/Formatting.test-utils");
  return pinFormattingLocale(await importOriginal<typeof import("@msqd/lydia/Models/Formatting")>(), "en-US");
});

const transaction: Transaction = {
  id: "tx001",
  url: "/api/users",
  httpRequestMethod: "GET",
  status: "Successful",
  httpResponseStatusCode: 200,
  timestamp: "2024-03-20T10:30:00Z",
  responseTime: 120,
  client: "Test Client",
};

describe("DurationDisplay", () => {
  it.each([0, 999, 1000, 1234, 65_000])("prints %i ms as the formatted duration", (responseTime) => {
    customRender(<DurationDisplay transaction={{ ...transaction, responseTime }} />);

    expect(screen.getByText(shown(responseTime))).toBeInTheDocument();
  });

  const noDuration = [undefined, null, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -1];

  it.each(noDuration)("shows neither a duration nor an estimated grade for %s", (responseTime) => {
    customRender(<DurationDisplay transaction={{ ...transaction, responseTime }} />);

    expect(screen.getByRole("img", { name: "No duration" })).toHaveTextContent("—");
    expect(screen.queryByRole("img", { name: /TPDEX/ })).not.toBeInTheDocument();
  });

  it("keeps a measured grade without a duration", () => {
    customRender(<DurationDisplay transaction={{ ...transaction, responseTime: null, tpdex: 90 }} />);

    expect(screen.getByRole("img", { name: "TPDEX B, 90 out of 100" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "No duration" })).toBeInTheDocument();
  });

  it("estimates the grade of a null tpdex from the duration", () => {
    customRender(<DurationDisplay transaction={{ ...transaction, tpdex: null as unknown as undefined }} />);

    expect(screen.getByRole("img", { name: /^Estimated TPDEX/ })).toBeInTheDocument();
  });

  it.each([undefined, null, 4000])("shows the abandoned badge in place of a duration of %s", (responseTime) => {
    customRender(<DurationDisplay transaction={{ ...transaction, status: "Abandoned", responseTime }} />);

    expect(screen.getByText("Abandoned")).toBeInTheDocument();
    expect(screen.queryByText(shown(4000))).not.toBeInTheDocument();
    expect(screen.queryByText("—")).not.toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("keeps a measured grade beside the abandoned badge", () => {
    customRender(<DurationDisplay transaction={{ ...transaction, status: "Abandoned", tpdex: 90 }} />);

    expect(screen.getByRole("img", { name: "TPDEX B, 90 out of 100" })).toBeInTheDocument();
    expect(screen.getByText("Abandoned")).toBeInTheDocument();
  });

  // Written out: a text derived from `formatDuration` would follow it, were it to read 0 as no duration.
  it("reads a duration of 0 as measured", () => {
    customRender(<DurationDisplay transaction={{ ...transaction, responseTime: 0 }} />);

    expect(screen.getByText("0.0 ms")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /^Estimated TPDEX A\+\+/ })).toBeInTheDocument();
  });
});

describe("DurationDisplay with an odd field", () => {
  const odd = (overrides: Record<string, unknown>) =>
    customRender(<DurationDisplay transaction={{ ...transaction, ...overrides } as Transaction} />);

  it.each(NOT_NUMBERS)("estimates from the duration for a tpdex of %s", (_label, tpdex) => {
    odd({ tpdex });

    expect(screen.getByRole("img", { name: /^Estimated TPDEX/ })).toBeInTheDocument();
  });

  it.each(NOT_NUMBERS)("shows no grade for a tpdex of %s without a duration", (_label, tpdex) => {
    odd({ tpdex, responseTime: null });

    expect(screen.queryByRole("img", { name: /TPDEX/ })).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: "No duration" })).toBeInTheDocument();
  });

  it.each(NOT_NUMBERS.filter(([, value]) => value !== "200"))("shows a dash for a duration of %s", (_label, time) => {
    odd({ responseTime: time });

    expect(screen.getByRole("img", { name: "No duration" })).toBeInTheDocument();
  });
});
