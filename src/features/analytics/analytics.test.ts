import { describe, expect, it } from "vitest";
import { chartBuckets, cycleRange, dateRange, eventAmount, groupSpending, inRange, previousRange, summarize } from "./analytics";
import type { Account, Transaction } from "../../shared/models/finance";
const accounts: Account[] = ["bank", "investment", "investment2"].map(id => ({ id, name: id, type: id === "bank" ? "bank" : "investment", openingBalanceMinor: 0, currentBalanceMinor: 0, paymentModes: [] }));
const expense: Transaction = { id: "expense", type: "EXPENSE", amountMinor: 10000, eventId: "trip", eventAmount: 2500, sourceAccountId: "bank", date: "2026-12-24T12:00:00", category: "Food", note: "Meal", scope: "personal" };
describe("analytics financial boundaries", () => {
  it("uses partial allocations in event categories and charts without modifying expenses", () => {
    expect(groupSpending([expense], t => t.category!, eventAmount)).toEqual([["Food", 2500]]);
    const range = { start: new Date(2026, 11, 1), end: new Date(2026, 11, 31) };
    expect(chartBuckets([expense], range, "monthly", accounts, true)[0].expense).toBe(25);
    expect(chartBuckets([expense], range, "monthly", accounts, false)[0].expense).toBe(100);
    expect(eventAmount({ ...expense, eventAmount: undefined })).toBe(10000);
    expect(expense.amountMinor).toBe(10000);
  });
  it("separates valuation adjustments and ignores investment-to-investment transfers", () => {
    const transfer: Transaction = { ...expense, type: "TRANSFER", sourceAccountId: "bank", destinationAccountId: "investment" };
    const result = summarize([expense, transfer, { ...transfer, amountMinor: 3000, sourceAccountId: "investment", destinationAccountId: "bank" }, { ...transfer, sourceAccountId: "investment2" }, { ...expense, type: "INCOME", category: "Balance adjustment", note: "Balance adjustment", amountMinor: 8000 }], accounts);
    expect(result).toEqual({ income: 0, expense: 10000, contributions: 10000, withdrawals: 3000, adjustments: 8000 });
  });
  it("clamps short-month budget boundaries without skipping a cycle", () => {
    const range = cycleRange(new Date(2024, 1, 29, 12), 31);
    expect(range.start).toEqual(new Date(2024, 1, 29));
    expect(range.end).toEqual(new Date(2024, 2, 30));
    expect(cycleRange(new Date(2024, 1, 28), 31).start).toEqual(new Date(2024, 0, 31));
  });
  it("includes the whole final day and compares equal elapsed month days", () => {
    const now = new Date(2026, 11, 24, 12);
    const range = dateRange("month", now, 1, "", "")!;
    expect(inRange({ ...expense, date: "2026-12-31T23:59:59" }, range)).toBe(true);
    expect(inRange({ ...expense, date: "2027-01-01T00:00:00" }, range)).toBe(false);
    const comparison = previousRange(range, now);
    expect(comparison.previous.start).toEqual(new Date(2026, 10, 1));
    expect(comparison.previous.end).toEqual(new Date(2026, 10, 24));
  });
  it("keeps weekly buckets distinct across multiple years", () => {
    const range = { start: new Date(2025, 11, 29), end: new Date(2027, 0, 5) };
    const data = chartBuckets([expense], range, "weekly", accounts, true);
    expect(new Set(data.map(d => d.key)).size).toBe(data.length);
    expect(data.reduce((s, d) => s + d.expense, 0)).toBe(25);
  });
});
