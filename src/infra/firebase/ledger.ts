import { collection, doc, onSnapshot, runTransaction, type Unsubscribe } from "firebase/firestore";
import { db } from "./firebase";
import { balanceAdjustment, prepareLegacyLedger, validateTransaction, withBalances } from "../../domain/ledger";
import type { Account, FinanceState, Transaction } from "../../state/FinanceStore";

const accountsPath = (uid: string) => collection(db, "users", uid, "accounts");
const transactionsPath = (uid: string) => collection(db, "users", uid, "transactions");
const markerPath = (uid: string) => doc(db, "users", uid, "data", "ledgerMigration");
const clean = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export function subscribeLedger(uid: string, onChange: (state: FinanceState) => void, onError: (error: Error) => void): Unsubscribe {
  let accounts: Account[] | undefined;
  let transactions: Transaction[] | undefined;
  const publish = () => { if (accounts && transactions) onChange(withBalances(accounts, transactions)); };
  const stopAccounts = onSnapshot(accountsPath(uid), snapshot => {
    accounts = snapshot.docs.map(item => ({ ...item.data(), id: item.id }) as Account);
    publish();
  }, onError);
  const stopTransactions = onSnapshot(transactionsPath(uid), snapshot => {
    transactions = snapshot.docs.map(item => ({ ...item.data(), id: item.id }) as Transaction);
    publish();
  }, onError);
  return () => { stopAccounts(); stopTransactions(); };
}

export async function ensureCashWallet(uid: string): Promise<void> {
  const ref = doc(accountsPath(uid), "cash-wallet");
  await runTransaction(db, async tx => {
    if ((await tx.get(ref)).exists()) return;
    tx.set(ref, { name: "Cash Wallet", type: "cash", openingBalanceMinor: 0, currentBalanceMinor: 0, version: 1, paymentModes: [{ id: "cash", name: "Cash", enabled: true }] });
  });
}

export async function createCloudAccount(uid: string, input: Omit<Account, "id" | "currentBalanceMinor">): Promise<void> {
  if (!input.name.trim() || !Number.isSafeInteger(input.openingBalanceMinor) || input.openingBalanceMinor < 0) throw new Error("Enter a valid account name and opening balance.");
  await runTransaction(db, async tx => {
    tx.set(doc(accountsPath(uid)), clean({ ...input, name: input.name.trim(), currentBalanceMinor: input.openingBalanceMinor, version: 1 }));
  });
}

export async function updateCloudAccount(uid: string, id: string, changes: Partial<Account>): Promise<void> {
  const ref = doc(accountsPath(uid), id);
  await runTransaction(db, async tx => {
    const old = await tx.get(ref);
    if (!old.exists()) throw new Error("Account no longer exists.");
    const { currentBalanceMinor: _derived, ...stored } = changes;
    void _derived;
    tx.update(ref, { ...clean(stored), version: (old.data().version ?? 1) + 1 });
  });
}

export async function addCloudTransaction(uid: string, input: Omit<Transaction, "id">): Promise<void> {
  const sourceRef = input.sourceAccountId ? doc(accountsPath(uid), input.sourceAccountId) : null;
  const destinationRef = input.destinationAccountId ? doc(accountsPath(uid), input.destinationAccountId) : null;
  await runTransaction(db, async tx => {
    const refs = [sourceRef, destinationRef].filter((ref): ref is NonNullable<typeof ref> => !!ref);
    const accounts = await Promise.all(refs.map(async ref => { const snapshot = await tx.get(ref); return snapshot.exists() ? { ...snapshot.data(), id: ref.id } as Account : null; }));
    validateTransaction(input, accounts.filter((account): account is Account => account !== null));
    for (const account of accounts) {
      if (!account) continue;
      const delta = (account.id === input.destinationAccountId ? input.amountMinor : 0) - (account.id === input.sourceAccountId ? input.amountMinor : 0);
      tx.update(doc(accountsPath(uid), account.id), { currentBalanceMinor: account.currentBalanceMinor + delta, version: (account.version ?? 1) + 1 });
    }
    tx.set(doc(transactionsPath(uid)), { ...clean(input), version: 1 });
  });
}

export async function updateCloudTransaction(uid: string, old: Transaction, changes: Partial<Transaction>): Promise<void> {
  const ref = doc(transactionsPath(uid), old.id);
  await runTransaction(db, async tx => {
    const snapshot = await tx.get(ref);
    if (!snapshot.exists() || (snapshot.data().version ?? 1) !== (old.version ?? 1)) throw new Error("This entry changed on another device. Reload it before editing.");
    const next = { ...old, ...changes };
    const refs = [next.sourceAccountId, next.destinationAccountId].filter((id): id is string => !!id).map(id => doc(accountsPath(uid), id));
    const accounts = await Promise.all(refs.map(async accountRef => { const account = await tx.get(accountRef); return account.exists() ? { ...account.data(), id: accountRef.id } as Account : null; }));
    validateTransaction(next, accounts.filter((account): account is Account => account !== null));
    const oldData = snapshot.data() as Transaction;
    const affectedIds = [...new Set([oldData.sourceAccountId, oldData.destinationAccountId, next.sourceAccountId, next.destinationAccountId].filter((id): id is string => !!id))];
    const affected = await Promise.all(affectedIds.map(async id => { const account = await tx.get(doc(accountsPath(uid), id)); return { id, data: account.data() as Account | undefined }; }));
    for (const account of affected) {
      if (!account.data) throw new Error("A linked account no longer exists.");
      const oldDelta = (oldData.destinationAccountId === account.id ? oldData.amountMinor : 0) - (oldData.sourceAccountId === account.id ? oldData.amountMinor : 0);
      const newDelta = (next.destinationAccountId === account.id ? next.amountMinor : 0) - (next.sourceAccountId === account.id ? next.amountMinor : 0);
      tx.update(doc(accountsPath(uid), account.id), { currentBalanceMinor: account.data.currentBalanceMinor - oldDelta + newDelta, version: (account.data.version ?? 1) + 1 });
    }
    tx.set(ref, { ...clean(next), version: (old.version ?? 1) + 1 });
  });
}

export async function deleteCloudTransaction(uid: string, old: Transaction): Promise<void> {
  const ref = doc(transactionsPath(uid), old.id);
  await runTransaction(db, async tx => {
    const snapshot = await tx.get(ref);
    if (!snapshot.exists() || (snapshot.data().version ?? 1) !== (old.version ?? 1)) throw new Error("This entry changed on another device. Reload it before deleting.");
    const refs = [old.sourceAccountId, old.destinationAccountId].filter((id): id is string => !!id);
    const accounts = await Promise.all(refs.map(async id => { const account = await tx.get(doc(accountsPath(uid), id)); return { id, data: account.data() as Account | undefined }; }));
    for (const account of accounts) {
      if (!account.data) throw new Error("A linked account no longer exists.");
      const delta = (old.destinationAccountId === account.id ? old.amountMinor : 0) - (old.sourceAccountId === account.id ? old.amountMinor : 0);
      tx.update(doc(accountsPath(uid), account.id), { currentBalanceMinor: account.data.currentBalanceMinor - delta, version: (account.data.version ?? 1) + 1 });
    }
    tx.delete(ref);
  });
}

export async function setCloudAccountBalance(uid: string, account: Account, target: number): Promise<void> {
  if (!Number.isSafeInteger(target) || target < 0) throw new Error("Enter a valid balance.");
  const ref = doc(accountsPath(uid), account.id);
  await runTransaction(db, async tx => {
    const snapshot = await tx.get(ref);
    if (!snapshot.exists()) throw new Error("Account no longer exists.");
    const current = snapshot.data().currentBalanceMinor as number;
    const adjustment = balanceAdjustment(account.id, current, target, new Date().toISOString());
    if (!adjustment) return;
    tx.update(ref, { currentBalanceMinor: target, version: (snapshot.data().version ?? 1) + 1 });
    tx.set(doc(transactionsPath(uid)), { ...adjustment, version: 1 });
  });
}

export async function importLegacyLedger(uid: string, old: FinanceState): Promise<void> {
  const prepared = prepareLegacyLedger(old);
  if (prepared.accounts.length + prepared.transactions.length > 400) throw new Error("This browser ledger is too large for one-step import. Export a JSON backup first.");
  await runTransaction(db, async tx => {
    if ((await tx.get(markerPath(uid))).exists()) throw new Error("This account has already imported browser data.");
    const wallet = await tx.get(doc(accountsPath(uid), "cash-wallet"));
    if (wallet.exists() && wallet.data().openingBalanceMinor !== 0) throw new Error("Cloud ledger already has data. Import cancelled.");
    for (const account of prepared.accounts) tx.set(doc(accountsPath(uid), account.id), clean({ ...account, version: 1 }));
    for (const transaction of prepared.transactions) tx.set(doc(transactionsPath(uid), transaction.id), { ...clean(transaction), version: 1 });
    tx.set(markerPath(uid), { importedAt: new Date().toISOString(), accountCount: prepared.accounts.length, transactionCount: prepared.transactions.length });
  });
}
