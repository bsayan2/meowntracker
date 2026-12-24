import { addDays, addMonths, differenceInCalendarDays, endOfMonth, endOfYear, format, startOfMonth, startOfWeek, startOfYear } from "date-fns";
import type { Account, Transaction } from "../../shared/models/finance";

export type RangePreset = "month" | "previous" | "cycle" | "year" | "custom" | "all";
export type DateRange = { start: Date; end: Date };
export const dayKey = (date: Date) => format(date, "yyyy-MM-dd");
export function cycleRange(now: Date, day: number): DateRange {
  const anchor = (month: Date) => new Date(month.getFullYear(), month.getMonth(), Math.min(Math.max(1, day), endOfMonth(month).getDate()));
  const start = anchor(now) <= now ? anchor(now) : anchor(addMonths(startOfMonth(now), -1));
  return { start, end: addDays(anchor(addMonths(startOfMonth(start), 1)), -1) };
}
export function dateRange(preset: RangePreset, now: Date, cycleDay: number, start: string, end: string): DateRange | null {
  if (preset === "all") return null;
  if (preset === "custom") return { start: new Date(`${start}T00:00:00`), end: new Date(`${end}T00:00:00`) };
  if (preset === "cycle") return cycleRange(now, cycleDay);
  const month = preset === "previous" ? addMonths(now, -1) : now;
  return preset === "year" ? { start: startOfYear(now), end: endOfYear(now) } : { start: startOfMonth(month), end: endOfMonth(month) };
}
export function inRange(t: Transaction, range: DateRange | null): boolean {
  const date = new Date(t.date);
  return !range || (dayKey(date) >= dayKey(range.start) && dayKey(date) <= dayKey(range.end));
}
export const isAdjustment = (t: Transaction) => ["Balance adjustment", "Opening balance"].includes(t.category || "") && /balance adjustment|opening balance/i.test(t.note);
export const eventAmount = (t: Transaction) => t.eventAmount ?? t.amountMinor;
export function summarize(entries: Transaction[], accounts: Account[]) {
  const investments = new Set(accounts.filter(a => a.type === "investment").map(a => a.id));
  let income = 0, expense = 0, contributions = 0, withdrawals = 0, adjustments = 0;
  for (const t of entries) {
    if (isAdjustment(t)) { adjustments += (t.type === "EXPENSE" ? -1 : 1) * t.amountMinor; continue; }
    if (t.type === "INCOME") income += t.amountMinor;
    if (t.type === "EXPENSE") expense += t.amountMinor;
    if (t.type === "TRANSFER") {
      if (investments.has(t.destinationAccountId || "") && !investments.has(t.sourceAccountId || "")) contributions += t.amountMinor;
      if (investments.has(t.sourceAccountId || "") && !investments.has(t.destinationAccountId || "")) withdrawals += t.amountMinor;
    }
  }
  return { income, expense, contributions, withdrawals, adjustments };
}
export function previousRange(range: DateRange, now: Date): { current: DateRange; previous: DateRange } {
  const end = range.end > now ? now : range.end;
  const days = Math.max(0, differenceInCalendarDays(end, range.start));
  // Calendar months and years compare the same elapsed days, capped to the previous period.
  const fullMonth = range.start.getDate() === 1 && dayKey(range.end) === dayKey(endOfMonth(range.start));
  const fullYear = dayKey(range.start) === dayKey(startOfYear(range.start)) && dayKey(range.end) === dayKey(endOfYear(range.start));
  const previousStart = fullYear ? new Date(range.start.getFullYear() - 1, 0, 1) : fullMonth ? addMonths(range.start, -1) : addDays(range.start, -(differenceInCalendarDays(range.end, range.start) + 1));
  const previousEnd = fullYear ? endOfYear(previousStart) : fullMonth ? endOfMonth(previousStart) : addDays(range.start, -1);
  return { current: { start: range.start, end }, previous: { start: previousStart, end: new Date(Math.min(addDays(previousStart, days).getTime(), previousEnd.getTime())) } };
}
export function groupSpending(entries: Transaction[], key: (t: Transaction) => string, amount = (t: Transaction) => t.amountMinor) {
  const groups = new Map<string, number>();
  entries.forEach(t => groups.set(key(t), (groups.get(key(t)) || 0) + amount(t)));
  return [...groups].sort((a, b) => b[1] - a[1]);
}
export function chartBuckets(entries: Transaction[], range: DateRange, period: "daily" | "weekly" | "monthly", accounts: Account[], event: boolean) {
  const bucketDate = (date: Date) => period === "monthly" ? startOfMonth(date) : period === "weekly" ? startOfWeek(date, { weekStartsOn: 1 }) : new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const buckets = new Map<string, { key: string; label: string; income: number; expense: number; invested: number }>();
  for (let d = bucketDate(range.start); d <= range.end; d = period === "monthly" ? addMonths(d, 1) : addDays(d, period === "weekly" ? 7 : 1)) {
    const key = dayKey(d);
    buckets.set(key, { key, label: format(d, period === "monthly" ? "MMM yy" : "d MMM yy"), income: 0, expense: 0, invested: 0 });
  }
  entries.forEach(t => {
    const bucket = buckets.get(dayKey(bucketDate(new Date(t.date))));
    if (!bucket || isAdjustment(t)) return;
    const totals = summarize([t], accounts);
    bucket.income += totals.income / 100;
    bucket.expense += (event ? eventAmount(t) : totals.expense) / 100;
    bucket.invested += (totals.contributions - totals.withdrawals) / 100;
  });
  return [...buckets.values()];
}
