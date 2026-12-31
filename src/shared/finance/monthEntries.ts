import { formatISO, parseISO } from "date-fns";
import type { Transaction } from "../models/finance";

export function localDay(date: Date) {
  return formatISO(date, { representation: "date" });
}

export function monthEntries(entries: Transaction[], month: Date) {
  const prefix = localDay(month).slice(0, 7);
  return entries.filter(t => localDay(parseISO(t.date)).startsWith(prefix));
}

export function groupDays(entries: Transaction[]) {
  const days: Record<string, Transaction[]> = {};
  for (const entry of entries) {
    const key = localDay(parseISO(entry.date));
    (days[key] ??= []).push(entry);
  }
  return days;
}
