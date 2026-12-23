import type { SpendingEvent } from "../models/event";
import type { Transaction } from "../models/finance";

type Allocation = Pick<Transaction, "type" | "amountMinor" | "eventId" | "eventAmount">;

export function normalizeEventAllocation<T extends Allocation>(transaction: T): T {
  const { eventId, eventAmount, ...rest } = transaction;
  if (eventId === undefined || eventId === "") {
    if (eventAmount !== undefined) throw new Error("Choose an event before allocating an amount.");
    return rest as T;
  }
  if (typeof eventId !== "string" || !eventId.trim()) throw new Error("Choose a valid event.");
  if (transaction.type !== "EXPENSE") throw new Error("Events can only be allocated to expenses.");
  const allocated = eventAmount ?? transaction.amountMinor;
  if (!Number.isSafeInteger(allocated) || allocated <= 0 || allocated > transaction.amountMinor) {
    throw new Error("Amount for event must be greater than zero and no more than the transaction amount.");
  }
  return { ...rest, eventId, eventAmount: allocated } as T;
}

export function validateEventSelection(event: SpendingEvent | undefined, previousEventId?: string): void {
  if (!event) throw new Error("This event no longer exists. Choose another event or None.");
  if (event.status !== "open" && event.id !== previousEventId) {
    throw new Error("This event is closed. Choose an open event or None.");
  }
}

export function eventSpendingTotals(transactions: Transaction[]): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const transaction of transactions) {
    if (transaction.type !== "EXPENSE" || !transaction.eventId) continue;
    const amount = transaction.eventAmount ?? transaction.amountMinor;
    if (Number.isSafeInteger(amount) && amount > 0 && amount <= transaction.amountMinor) {
      totals[transaction.eventId] = (totals[transaction.eventId] ?? 0) + amount;
    }
  }
  return totals;
}
