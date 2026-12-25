import { deleteDoc, onSnapshot, runTransaction, serverTimestamp, setDoc, Timestamp, type Unsubscribe } from "firebase/firestore";
import { db } from "../../shared/firebase/firebase";
import { newUserSchedule, userSchedule, userScheduleCollection } from "../../shared/firebase/queries";
import { nextOccurrence, todayInZone } from "./recurrence";
import type { Schedule } from "../../shared/models/schedule";
import type { RecurringBill } from "./legacyBill";

export function subscribeSchedules(uid: string, onChange: (items: Schedule[]) => void, onError: (error: Error) => void): Unsubscribe {
  return onSnapshot(userScheduleCollection(uid), { includeMetadataChanges: true }, snapshot => {
    if (snapshot.metadata.fromCache) return;
    onChange(snapshot.docs.map(item => {
      const data = item.data();
      return { ...data, id: item.id, createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : data.createdAt } as Schedule;
    }));
  }, onError);
}

export async function createSchedule(uid: string, input: Omit<Schedule, "id" | "lastProcessedDate">): Promise<void> {
  if (!input.name.trim() || !input.sourceAccountId || !Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(input.startDate) || Number.isNaN(Date.parse(`${input.startDate}T12:00:00Z`))) throw new Error("Enter a valid schedule.");
  if (input.type === "TRANSFER" && (!input.destinationAccountId || input.destinationAccountId === input.sourceAccountId)) throw new Error("Choose a different destination account.");
  if (input.type === "EXPENSE" && !input.category) throw new Error("Choose an expense category.");
  await setDoc(newUserSchedule(uid), { ...input, name: input.name.trim(), createdAt: serverTimestamp() });
}

export async function updateSchedule(uid: string, id: string, input: Omit<Schedule, "id" | "lastProcessedDate">): Promise<void> {
  if (!input.name.trim() || !input.sourceAccountId || !Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(input.startDate) || Number.isNaN(Date.parse(`${input.startDate}T12:00:00Z`))) throw new Error("Enter a valid schedule.");
  if (input.type === "TRANSFER" && (!input.destinationAccountId || input.destinationAccountId === input.sourceAccountId)) throw new Error("Choose a different destination account.");
  if (input.type === "EXPENSE" && !input.category) throw new Error("Choose an expense category.");
  const ref = userSchedule(uid, id);
  await runTransaction(db, async tx => {
    const snapshot = await tx.get(ref);
    if (!snapshot.exists()) throw new Error("Schedule no longer exists.");
    const current = snapshot.data() as Schedule;
    const updated: Schedule = { ...input, id, name: input.name.trim(), ...(current.lastProcessedDate ? { lastProcessedDate: current.lastProcessedDate } : {}) };
    let nextDueDate = input.startDate;
    while (current.lastProcessedDate && nextDueDate <= current.lastProcessedDate) nextDueDate = nextOccurrence(updated, nextDueDate);
    const { id: _id, ...stored } = { ...updated, nextDueDate };
    void _id;
    // Preserve the original server timestamp even when the editor omits it.
    const { createdAt: _createdAt, ...changes } = stored;
    void _createdAt;
    tx.set(ref, { ...changes, ...(current.createdAt !== undefined ? { createdAt: current.createdAt } : {}) });
  });
}

export async function setScheduleActive(uid: string, id: string, active: boolean): Promise<void> {
  const ref = userSchedule(uid, id);
  await runTransaction(db, async tx => {
    const current = await tx.get(ref);
    if (!current.exists()) throw new Error("Schedule no longer exists.");
    tx.update(ref, { active });
  });
}

export async function deleteSchedule(uid: string, id: string): Promise<void> {
  await deleteDoc(userSchedule(uid, id));
}

export async function migrateLocalBills(uid: string, workspaceId: string): Promise<void> {
  const key = `meown-bills-${workspaceId}`;
  const raw = localStorage.getItem(key);
  if (!raw) return;
  const bills = JSON.parse(raw) as RecurringBill[];
  const today = todayInZone(Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata");
  let skipped = false;
  for (const bill of bills) {
    if (!bill.id || !bill.due || !/^\d{4}-\d{2}-\d{2}$/.test(bill.due) || Number.isNaN(Date.parse(`${bill.due}T12:00:00Z`)) || !Number.isFinite(bill.amount) || bill.amount <= 0) { skipped = true; continue; }
    const id = `legacy_${bill.id}`;
    const ref = userSchedule(uid, id);
    const base: Schedule = {
      id, name: bill.name, type: "EXPENSE", amountMinor: Math.round(bill.amount * 100),
      sourceAccountId: bill.accountId || "", paymentModeId: bill.modeId || "",
      category: "Housing & Bills", subcategory: bill.subcategory || "", scope: "personal",
      frequency: "monthly", startDate: bill.due, nextDueDate: bill.due, active: false,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata",
    };
    while (base.nextDueDate < today) base.nextDueDate = nextOccurrence(base, base.nextDueDate);
    const { id: _id, ...stored } = base;
    void _id;
    await runTransaction(db, async tx => {
      if (!(await tx.get(ref)).exists()) tx.set(ref, stored);
    });
  }
  if (!skipped) localStorage.removeItem(key);
}
