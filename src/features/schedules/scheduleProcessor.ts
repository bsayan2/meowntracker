import { getDocs, runTransaction, serverTimestamp, type DocumentData, type QueryDocumentSnapshot, type QuerySnapshot } from "firebase/firestore";
import { db } from "../../shared/firebase/firebase";
import { dueScheduleQuery, userAccount, userSchedule, userTransaction } from "../../shared/firebase/queries";
import { nextOccurrence, occurrenceId, scheduledEntry, todayInZone } from "./recurrence";
import { validateTransaction } from "../../shared/finance/ledger";
import type { Account } from "../../shared/models/finance";
import type { Schedule } from "../../shared/models/schedule";

export type SyncResult = { processed: number; failures: string[]; moreDue: boolean };

async function processOne(uid: string, id: string): Promise<"processed" | "not-due"> {
  const scheduleRef = userSchedule(uid, id);
  return runTransaction(db, async tx => {
    const scheduleSnapshot = await tx.get(scheduleRef);
    if (!scheduleSnapshot.exists()) return "not-due";
    const schedule = { ...scheduleSnapshot.data(), id } as Schedule;
    if (!schedule.active || schedule.nextDueDate > todayInZone(schedule.timeZone || "Asia/Kolkata")) return "not-due";
    const due = schedule.nextDueDate;
    const transactionRef = userTransaction(uid, occurrenceId(id, due));
    const sourceRef = userAccount(uid, schedule.sourceAccountId);
    const destinationRef = schedule.destinationAccountId ? userAccount(uid, schedule.destinationAccountId) : null;
    const [existing, sourceSnapshot, destinationSnapshot] = await Promise.all([
      tx.get(transactionRef), tx.get(sourceRef), destinationRef ? tx.get(destinationRef) : Promise.resolve(null),
    ]);
    if (existing.exists()) {
      tx.update(scheduleRef, { lastProcessedDate: due, nextDueDate: nextOccurrence(schedule, due) });
      return "not-due";
    }
    if (!sourceSnapshot.exists()) throw new Error(`${schedule.name}: source account is missing.`);
    const source = { ...sourceSnapshot.data(), id: sourceRef.id } as Account;
    const destination = destinationSnapshot?.exists() && destinationRef ? { ...destinationSnapshot.data(), id: destinationRef.id } as Account : null;
    const entry = scheduledEntry(schedule, due, new Date().toISOString());
    validateTransaction(entry, destination ? [source, destination] : [source]);
    if (source.currentBalanceMinor < schedule.amountMinor) throw new Error(`${schedule.name}: insufficient funds in ${source.name}.`);
    tx.update(sourceRef, { currentBalanceMinor: source.currentBalanceMinor - schedule.amountMinor, version: (source.version ?? 1) + 1 });
    if (destinationRef && destination) tx.update(destinationRef, { currentBalanceMinor: destination.currentBalanceMinor + schedule.amountMinor, version: (destination.version ?? 1) + 1 });
    tx.set(transactionRef, { ...JSON.parse(JSON.stringify(entry)), createdAt: serverTimestamp(), version: 1 });
    tx.update(scheduleRef, { lastProcessedDate: due, nextDueDate: nextOccurrence(schedule, due) });
    return "processed";
  });
}

export async function syncDueSchedules(uid: string): Promise<SyncResult> {
  const result: SyncResult = { processed: 0, failures: [], moreDue: false };
  const failed = new Set<string>();
  let cursor: QueryDocumentSnapshot | null = null;
  for (let batch = 0; batch < 10; batch++) {
    // Tomorrow UTC safely includes today's date in every time zone; processOne checks each schedule's own zone.
    const cutoff = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const snapshot: QuerySnapshot<DocumentData> = await getDocs(dueScheduleQuery(uid, cutoff, cursor ?? undefined));
    const pending = snapshot.docs.filter(item => !failed.has(item.id));
    if (!pending.length && snapshot.empty) { result.moreDue = failed.size > 0; return result; }
    let progressed = false;
    for (const item of pending) {
      try {
        if (await processOne(uid, item.id) === "processed") { result.processed++; progressed = true; }
      } catch (error) {
        failed.add(item.id);
        result.failures.push(error instanceof Error ? error.message : `${item.id}: processing failed.`);
      }
    }
    if (progressed) cursor = null;
    else cursor = snapshot.docs.at(-1) ?? null;
    if (snapshot.size < 25 && !progressed) { result.moreDue = failed.size > 0; return result; }
  }
  result.moreDue = true;
  return result;
}
