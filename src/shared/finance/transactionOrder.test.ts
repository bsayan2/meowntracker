import { describe, expect, it } from "vitest";
import type { Transaction } from "../models/finance";
import { compareTransactions } from "./transactionOrder";

const entry = (id: string, date: string, createdAt?: number): Transaction => ({
  id, date, createdAt, type: "EXPENSE", amountMinor: 100, sourceAccountId: "cash",
  note: id, scope: "personal",
});
const orderedIds = (items: Transaction[]) => [...items].sort(compareTransactions).map(item => item.id);

describe("transaction order", () => {
  it("places newly added entries first when all selected dates have the same noon timestamp", () => {
    const date = "2026-12-28T06:30:00.000Z";
    const items = [entry("z-first", date, 1000), entry("a-third", date, 3000), entry("m-second", date, 2000)];
    expect(orderedIds(items)).toEqual(["a-third", "m-second", "z-first"]);
    expect(orderedIds([...items].reverse())).toEqual(orderedIds(items));
  });

  it("keeps backdated entries under their selected day regardless of creation time", () => {
    expect(orderedIds([
      entry("backdated-new", "2026-12-27T12:00:00Z", 9000),
      entry("today-old", "2026-12-28T12:00:00Z", 1000),
      entry("backdated-old", "2026-12-27T12:00:00Z", 2000),
    ])).toEqual(["today-old", "backdated-new", "backdated-old"]);
  });

  it("keeps entries in position after an edit and moves them when their date changes", () => {
    const first = entry("first", "2026-12-28T12:00:00Z", 1000);
    const second = entry("second", first.date, 2000);
    expect(orderedIds([{ ...first, note: "Edited", version: 2 }, second])).toEqual(["second", "first"]);
    expect(orderedIds([{ ...first, date: "2026-12-29T12:00:00Z" }, second])).toEqual(["first", "second"]);
  });

  it("keeps unstamped legacy entries visible and resolves ties independently of snapshot order", () => {
    const items = [entry("z", "2026-12-28T12:00:00Z"), entry("a", "2026-12-28T12:00:00Z"), entry("new", "2026-12-28T12:00:00Z", 1000)];
    expect(orderedIds(items)).toEqual(["new", "a", "z"]);
    expect(orderedIds([...items].reverse())).toEqual(["new", "a", "z"]);
  });

  it("uses existing transaction times for legacy entries and IDs for identical creation timestamps", () => {
    expect(orderedIds([
      entry("morning", "2026-12-28T09:00:00Z"), entry("evening", "2026-12-28T18:00:00Z"),
    ])).toEqual(["evening", "morning"]);
    const tied = [entry("z", "2026-12-28T12:00:00Z", 1000), entry("a", "2026-12-28T12:00:00Z", 1000)];
    expect(orderedIds(tied)).toEqual(["a", "z"]);
    expect(compareTransactions(tied[0], tied[0])).toBe(0);
  });

  it("applies the same ordering to income, transfers, adjustments and scheduled entries", () => {
    const date = "2026-12-28T12:00:00Z";
    const items: Transaction[] = [
      entry("expense", date, 1000), { ...entry("income", date, 2000), type: "INCOME" },
      { ...entry("transfer", date, 3000), type: "TRANSFER" },
      { ...entry("adjustment", date, 4000), category: "Balance adjustment" },
      { ...entry("scheduled", date, 5000), scheduleId: "bill", processedAt: date },
    ];
    expect(orderedIds(items)).toEqual(["scheduled", "adjustment", "transfer", "income", "expense"]);
  });
});
