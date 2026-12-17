import { formatDuration } from "@msqd/lydia/Models/Formatting";
import type { Transaction } from "@msqd/lydia/Models/Transactions/types";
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
  method: "GET",
  status: "Successful",
  statusCode: 200,
  timestamp: "2024-03-20T10:30:00Z",
  responseTime: 120,
  client: "Test Client",
};

describe("DurationDisplay", () => {
  it.each([0, 999, 1000, 1234, 65_000])("prints %i ms as the formatted duration", (responseTime) => {
    customRender(<DurationDisplay transaction={{ ...transaction, responseTime }} />);

    expect(screen.getByText(shown(responseTime))).toBeInTheDocument();
  });
});
