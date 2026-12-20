export type RecurringBill = {
  id: string;
  name: string;
  amount: number;
  cadence: string;
  active: boolean;
  due?: string;
  paid?: boolean;
  paidMonth?: string;
  accountId?: string;
  modeId?: string;
  subcategory?: string;
  autopay?: boolean;
};

export function billMonth(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function billDueThisMonth(bill: RecurringBill, now: Date) {
  if (!bill.due) return null;
  const original = new Date(`${bill.due}T12:00:00`);
  if (Number.isNaN(original.getTime())) return null;
  const first = new Date(now.getFullYear(), now.getMonth(), 1, 12);
  if (original > new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59)) return null;
  const lastDay = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return new Date(first.getFullYear(), first.getMonth(), Math.min(original.getDate(), lastDay), 12);
}

export function billPaidThisMonth(bill: RecurringBill, now: Date) {
  if (bill.paidMonth) return bill.paidMonth === billMonth(now);
  if (!bill.paid || !bill.due) return false;
  return bill.due.slice(0, 7) === billMonth(now);
}
