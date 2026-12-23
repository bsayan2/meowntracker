import { describe, expect, it } from "vitest";
import { eventSpendingTotals, normalizeEventAllocation, validateEventSelection } from "./events";
import { balanceOf, validateTransaction } from "./ledger";
import type { SpendingEvent } from "../models/event";
import type { Account, Transaction } from "../models/finance";

const account: Account = { id: "cash", name: "Cash", type: "cash", openingBalanceMinor: 10000, currentBalanceMinor: 10000, paymentModes: [] };
const expense: Transaction = { id: "expense", type: "EXPENSE", amountMinor: 2500, sourceAccountId: account.id, note: "", date: "2026-12-20", scope: "personal", category: "Food" };
const event: SpendingEvent = { id: "trip", name: "Trip", icon: "✈️", status: "open", createdAt: "2026-12-20T00:00:00Z" };

describe("event allocation", () => {
  it("leaves legacy and unallocated transactions unchanged", () => {
    expect(normalizeEventAllocation(expense)).toEqual(expense);
    expect(eventSpendingTotals([expense])).toEqual({});
    expect(() => validateTransaction(expense, [account])).not.toThrow();
  });
  it("defaults an omitted allocation to the full expense in paise", () => {
    expect(normalizeEventAllocation({ ...expense, eventId: event.id }).eventAmount).toBe(2500);
  });
  it("preserves a partial allocation without changing the account debit", () => {
    const allocated = normalizeEventAllocation({ ...expense, eventId: event.id, eventAmount: 501 });
    expect(allocated.eventAmount).toBe(501);
    expect(balanceOf(account, [allocated])).toBe(7500);
    validateTransaction(allocated, [account]);
  });
  it.each([0, -1, 2501, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])("rejects invalid allocated amount %s", eventAmount => {
    expect(() => validateTransaction({ ...expense, eventId: event.id, eventAmount }, [account])).toThrow(/Amount for event/);
  });
  it("rejects an allocation without an event", () => {
    expect(() => normalizeEventAllocation({ ...expense, eventAmount: 100 })).toThrow(/Choose an event/);
  });
  it.each(["INCOME", "TRANSFER"] as const)("does not classify %s as event spending", type => {
    expect(() => normalizeEventAllocation({ ...expense, type, eventId: event.id })).toThrow(/only be allocated to expenses/);
  });
  it("clears both optional fields when an allocation is removed", () => {
    const updated = normalizeEventAllocation({ ...expense, eventId: undefined, eventAmount: undefined });
    expect(updated).not.toHaveProperty("eventId");
    expect(updated).not.toHaveProperty("eventAmount");
  });
  it("blocks missing or closed events for new allocations but preserves existing closed links", () => {
    expect(() => validateEventSelection(undefined)).toThrow(/no longer exists/);
    expect(() => validateEventSelection(event)).not.toThrow();
    expect(() => validateEventSelection({ ...event, status: "closed" })).toThrow(/closed/);
    expect(() => validateEventSelection({ ...event, status: "closed" }, event.id)).not.toThrow();
    expect(() => validateEventSelection({ ...event, status: "closed" }, "another-event")).toThrow(/closed/);
  });
});

describe("event spending totals", () => {
  const linked = { ...expense, eventId: event.id, eventAmount: 500 };
  it("combines allocations across categories and retains closed-event history", () => {
    const other = { ...expense, id: "other", category: "Transport", eventId: event.id, eventAmount: 1000 };
    expect(eventSpendingTotals([linked, other, expense])).toEqual({ trip: 1500 });
    expect(eventSpendingTotals([{ ...expense, eventId: event.id }])).toEqual({ trip: 2500 });
  });
  it("reflects edits, moving an expense to another event, and deleting entries", () => {
    expect(eventSpendingTotals([{ ...linked, eventAmount: 200 }])).toEqual({ trip: 200 });
    expect(eventSpendingTotals([{ ...linked, eventId: "wedding" }])).toEqual({ wedding: 500 });
    expect(eventSpendingTotals([])).toEqual({});
  });
  it("excludes income, transfers, and corrupt allocations", () => {
    expect(eventSpendingTotals([{ ...linked, type: "INCOME" }, { ...linked, type: "TRANSFER" }, { ...linked, eventAmount: 3000 }])).toEqual({});
  });
});
