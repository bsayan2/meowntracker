import type { Transaction } from "../models/finance";

/** Newest transaction day first, then newest entry on that day. Edits do not change creation time. */
export function compareTransactions(a: Transaction, b: Transaction): number {
  return b.date.slice(0, 10).localeCompare(a.date.slice(0, 10))
    || (b.createdAt ?? 0) - (a.createdAt ?? 0)
    || b.date.localeCompare(a.date)
    || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}
