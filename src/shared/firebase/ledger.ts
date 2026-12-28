import { getDocs, onSnapshot, runTransaction, serverTimestamp, Timestamp, type Unsubscribe } from "firebase/firestore";
import { db } from "./firebase";
import { userAccountCollection as accountsPath, userTransactionCollection as transactionsPath, userAccount, userTransaction, newUserAccount, newUserTransaction, userScheduleCollection, userPreferences, userEvent, userEventCollection } from "./queries";
import { balanceAdjustment, validateTransaction, withBalances } from "../finance/ledger";
import { normalizeEventAllocation, validateEventSelection } from "../finance/events";
import type { SpendingEvent } from "../models/event";
import type { Account, FinanceState, Transaction } from "../models/finance";
import { compareTransactions } from "../finance/transactionOrder";

const clean = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export function subscribeLedger(uid: string, onChange: (state: FinanceState) => void, onError: (error: Error) => void): Unsubscribe {
  let accounts: Account[] | undefined;
  let transactions: Transaction[] | undefined;
  const publish = () => { if (accounts && transactions) onChange(withBalances(accounts, transactions)); };
  const stopAccounts = onSnapshot(accountsPath(uid), { includeMetadataChanges: true }, snapshot => {
    if (snapshot.metadata.fromCache) return;
    accounts = snapshot.docs.map(item => {
      const data = item.data();
      return { ...data, id: item.id, createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : data.createdAt } as Account;
    });
    publish();
  }, onError);
  const stopTransactions = onSnapshot(transactionsPath(uid), { includeMetadataChanges: true }, snapshot => {
    if (snapshot.metadata.fromCache) return;
    transactions = snapshot.docs.map(item => {
      const data = item.data();
      return { ...data, id: item.id, createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : data.createdAt } as Transaction;
    }).sort(compareTransactions);
    publish();
  }, onError);
  return () => { stopAccounts(); stopTransactions(); };
}

export async function ensureCashWallet(uid: string): Promise<void> {
  const ref = userAccount(uid, "cash-wallet");
  await runTransaction(db, async tx => {
    if ((await tx.get(ref)).exists()) return;
    tx.set(ref, { name: "Cash Wallet", type: "cash", openingBalanceMinor: 0, currentBalanceMinor: 0, version: 1, createdAt: serverTimestamp(), paymentModes: [{ id: "cash", name: "Cash", enabled: true }] });
  });
}

export async function createCloudAccount(uid: string, input: Omit<Account, "id" | "currentBalanceMinor">): Promise<void> {
  if (!input.name.trim() || !Number.isSafeInteger(input.openingBalanceMinor) || input.openingBalanceMinor < 0) throw new Error("Enter a valid account name and opening balance.");
  await runTransaction(db, async tx => {
    tx.set(newUserAccount(uid), { ...clean({ ...input, name: input.name.trim(), paymentModes: input.type === "investment" ? [] : input.paymentModes, currentBalanceMinor: input.openingBalanceMinor, version: 1 }), createdAt: serverTimestamp() });
  });
}

export async function updateCloudAccount(uid: string, id: string, changes: Partial<Account>): Promise<void> {
  const ref = userAccount(uid, id);
  await runTransaction(db, async tx => {
    const old = await tx.get(ref);
    if (!old.exists()) throw new Error("Account no longer exists.");
    const { currentBalanceMinor: _derived, createdAt: _createdAt, ...stored } = changes;
    void _derived;
    void _createdAt;
    const nextType = stored.type ?? old.data().type;
    tx.update(ref, { ...clean(stored), ...(nextType === "investment" ? { paymentModes: [] } : {}), version: (old.data().version ?? 1) + 1 });
  });
}

export async function addCloudTransaction(uid: string, draft: Omit<Transaction, "id">): Promise<void> {
  const input = normalizeEventAllocation(draft);
  const sourceRef = input.sourceAccountId ? userAccount(uid, input.sourceAccountId) : null;
  const destinationRef = input.destinationAccountId ? userAccount(uid, input.destinationAccountId) : null;
  await runTransaction(db, async tx => {
    const refs = [sourceRef, destinationRef].filter((ref): ref is NonNullable<typeof ref> => !!ref);
    const accounts = await Promise.all(refs.map(async ref => { const snapshot = await tx.get(ref); return snapshot.exists() ? { ...snapshot.data(), id: ref.id } as Account : null; }));
    validateTransaction(input, accounts.filter((account): account is Account => account !== null));
    if (input.eventId) {
      const snapshot = await tx.get(userEvent(uid, input.eventId));
      validateEventSelection(snapshot.exists() ? { ...snapshot.data(), id: snapshot.id } as SpendingEvent : undefined);
    }
    for (const account of accounts) {
      if (!account) continue;
      const delta = (account.id === input.destinationAccountId ? input.amountMinor : 0) - (account.id === input.sourceAccountId ? input.amountMinor : 0);
      tx.update(userAccount(uid, account.id), { currentBalanceMinor: account.currentBalanceMinor + delta, version: (account.version ?? 1) + 1 });
    }
    tx.set(newUserTransaction(uid), { ...clean(input), createdAt: serverTimestamp(), version: 1 });
  });
}

export async function updateCloudTransaction(uid: string, old: Transaction, changes: Partial<Transaction>): Promise<void> {
  const ref = userTransaction(uid, old.id);
  await runTransaction(db, async tx => {
    const snapshot = await tx.get(ref);
    if (!snapshot.exists() || (snapshot.data().version ?? 1) !== (old.version ?? 1)) throw new Error("This entry changed on another device. Reload it before editing.");
    const oldData = snapshot.data() as Transaction;
    const next = normalizeEventAllocation({ ...oldData, id: old.id, ...changes });
    const refs = [next.sourceAccountId, next.destinationAccountId].filter((id): id is string => !!id).map(id => userAccount(uid, id));
    const accounts = await Promise.all(refs.map(async accountRef => { const account = await tx.get(accountRef); return account.exists() ? { ...account.data(), id: accountRef.id } as Account : null; }));
    validateTransaction(next, accounts.filter((account): account is Account => account !== null));
    if (next.eventId) {
      const event = await tx.get(userEvent(uid, next.eventId));
      validateEventSelection(event.exists() ? { ...event.data(), id: event.id } as SpendingEvent : undefined, oldData.eventId);
    }
    const affectedIds = [...new Set([oldData.sourceAccountId, oldData.destinationAccountId, next.sourceAccountId, next.destinationAccountId].filter((id): id is string => !!id))];
    const affected = await Promise.all(affectedIds.map(async id => { const account = await tx.get(userAccount(uid, id)); return { id, data: account.data() as Account | undefined }; }));
    for (const account of affected) {
      if (!account.data) throw new Error("A linked account no longer exists.");
      const oldDelta = (oldData.destinationAccountId === account.id ? oldData.amountMinor : 0) - (oldData.sourceAccountId === account.id ? oldData.amountMinor : 0);
      const newDelta = (next.destinationAccountId === account.id ? next.amountMinor : 0) - (next.sourceAccountId === account.id ? next.amountMinor : 0);
      tx.update(userAccount(uid, account.id), { currentBalanceMinor: account.data.currentBalanceMinor - oldDelta + newDelta, version: (account.data.version ?? 1) + 1 });
    }
    // Keep the original Firestore Timestamp intact instead of JSON-serializing it,
    // and ignore creation-time changes supplied by an editor or backup.
    const { createdAt: _createdAt, ...stored } = next;
    void _createdAt;
    tx.set(ref, { ...clean(stored), ...(oldData.createdAt !== undefined ? { createdAt: oldData.createdAt } : {}), version: (old.version ?? 1) + 1 });
  });
}

export async function deleteCloudTransaction(uid: string, old: Transaction): Promise<void> {
  const ref = userTransaction(uid, old.id);
  await runTransaction(db, async tx => {
    const snapshot = await tx.get(ref);
    if (!snapshot.exists() || (snapshot.data().version ?? 1) !== (old.version ?? 1)) throw new Error("This entry changed on another device. Reload it before deleting.");
    const refs = [old.sourceAccountId, old.destinationAccountId].filter((id): id is string => !!id);
    const accounts = await Promise.all(refs.map(async id => { const account = await tx.get(userAccount(uid, id)); return { id, data: account.data() as Account | undefined }; }));
    for (const account of accounts) {
      if (!account.data) throw new Error("A linked account no longer exists.");
      const delta = (old.destinationAccountId === account.id ? old.amountMinor : 0) - (old.sourceAccountId === account.id ? old.amountMinor : 0);
      tx.update(userAccount(uid, account.id), { currentBalanceMinor: account.data.currentBalanceMinor - delta, version: (account.data.version ?? 1) + 1 });
    }
    tx.delete(ref);
  });
}

export async function setCloudAccountBalance(uid: string, account: Account, target: number): Promise<void> {
  if (!Number.isSafeInteger(target) || target < 0) throw new Error("Enter a valid balance.");
  const ref = userAccount(uid, account.id);
  await runTransaction(db, async tx => {
    const snapshot = await tx.get(ref);
    if (!snapshot.exists()) throw new Error("Account no longer exists.");
    const current = snapshot.data().currentBalanceMinor as number;
    const adjustment = balanceAdjustment(account.id, current, target, new Date().toISOString());
    if (!adjustment) return;
    tx.update(ref, { currentBalanceMinor: target, version: (snapshot.data().version ?? 1) + 1 });
    tx.set(newUserTransaction(uid), { ...adjustment, createdAt: serverTimestamp(), version: 1 });
  });
}

export async function resetCloudLedger(uid: string): Promise<void> {
  const [accounts, transactions, schedules, events] = await Promise.all([
    getDocs(accountsPath(uid)), getDocs(transactionsPath(uid)), getDocs(userScheduleCollection(uid)), getDocs(userEventCollection(uid)),
  ]);
  const preferences = userPreferences(uid);
  if (accounts.size + transactions.size + schedules.size + events.size > 399) throw new Error("Too many records for one-step reset. Export a backup first.");
  await runTransaction(db, async tx => {
    const refs = [...accounts.docs, ...transactions.docs, ...schedules.docs, ...events.docs].map(item => item.ref);
    await Promise.all(refs.map(ref => tx.get(ref)));
    await tx.get(preferences);
    refs.forEach(ref => tx.delete(ref));
    tx.delete(preferences);
  });
  await ensureCashWallet(uid);
}
