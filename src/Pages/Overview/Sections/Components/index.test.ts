import { TransactionsHistoryView } from "@msqd/lydia/Elements/Charts";
import { describe, expect, it } from "vitest";
import * as deprecated from "./index";

describe("Pages/Overview/Sections/Components", () => {
  it("still re-exports TransactionsHistoryView from its new home in Elements/Charts", () => {
    expect(deprecated.TransactionsHistoryView).toBe(TransactionsHistoryView);
  });
});
