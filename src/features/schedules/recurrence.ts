import type { Transaction } from "../../shared/models/finance";
import type { Schedule } from "../../shared/models/schedule";

export function nextOccurrence(schedule: Schedule, date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  if (schedule.frequency === "daily") {
    const next = new Date(Date.UTC(year, month - 1, day + 1));
    return next.toISOString().slice(0, 10);
  }
  const [anchorYear, anchorMonth, anchorDay] = schedule.startDate.split("-").map(Number);
  void anchorYear;
  const targetYear = year + (schedule.frequency === "yearly" ? 1 : Math.floor(month / 12));
  const targetMonth = schedule.frequency === "yearly" ? anchorMonth : (month % 12) + 1;
  const lastDay = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate();
  return `${targetYear}-${String(targetMonth).padStart(2, "0")}-${String(Math.min(anchorDay, lastDay)).padStart(2, "0")}`;
}

export function occurrenceId(scheduleId: string, date: string): string {
  return `${scheduleId}_${date}`;
}

export function scheduledEntry(schedule: Schedule, due: string, processedAt: string): Omit<Transaction, "id"> {
  return {
    type: schedule.type, amountMinor: schedule.amountMinor, sourceAccountId: schedule.sourceAccountId,
    ...(schedule.type === "TRANSFER" ? { destinationAccountId: schedule.destinationAccountId } : { category: schedule.category, subcategory: schedule.subcategory, paymentModeId: schedule.paymentModeId }),
    note: schedule.name, date: `${due}T12:00:00.000Z`, scope: schedule.scope,
    scheduleId: schedule.id, scheduledFor: due, processedAt,
  };
}

export function localToday(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function todayInZone(timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const value = (type: string) => parts.find(part => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}
