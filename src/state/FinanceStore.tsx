import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { collection, getDocs, runTransaction } from "firebase/firestore";
import { db } from "../infra/firebase/firebase";
import { addCloudTransaction, createCloudAccount, deleteCloudTransaction, ensureCashWallet, setCloudAccountBalance, subscribeLedger, updateCloudAccount, updateCloudTransaction } from "../infra/firebase/ledger";

export type PaymentMode = { id: string; name: string; enabled: boolean };
export type Account = {
  id: string;
  name: string;
  type: "bank" | "cash" | "credit_card" | "investment";
  openingBalanceMinor: number;
  currentBalanceMinor: number;
  paymentModes: PaymentMode[];
  archived?: boolean;
  version?: number;
};
export type TxType = "EXPENSE" | "INCOME" | "TRANSFER";
export type Transaction = {
  id: string;
  type: TxType;
  amountMinor: number;
  sourceAccountId?: string;
  destinationAccountId?: string;
  category?: string;
  subcategory?: string;
  paymentModeId?: string;
  note: string;
  date: string;
  scope: "personal" | "family";
  version?: number;
};
export type FinanceState = { accounts: Account[]; transactions: Transaction[] };

type Store = FinanceState & {
  addAccount: (account: Omit<Account, "id" | "currentBalanceMinor">) => Promise<void>;
  addTransaction: (transaction: Omit<Transaction, "id">) => Promise<void>;
  updateAccount: (id: string, changes: Partial<Account>) => Promise<void>;
  setAccountBalance: (id: string, balanceMinor: number) => Promise<void>;
  updateTransaction: (id: string, changes: Partial<Transaction>, expectedVersion?: number) => Promise<void>;
  deleteTransaction: (id: string, expectedVersion?: number) => Promise<void>;
  deleteAccount: (id: string, deleteTransactions: boolean) => Promise<void>;
  resetAll: () => Promise<void>;
};

const storageKey = "meowntracker-finance-v1";
const initialState: FinanceState = {
  accounts: [{
    id: "cash-wallet",
    name: "Cash Wallet",
    type: "cash",
    openingBalanceMinor: 0,
    currentBalanceMinor: 0,
    paymentModes: [{ id: "cash", name: "Cash", enabled: true }],
  }],
  transactions: [],
};
const paymentModeNames = ["UPI", "Debit Card", "Credit Card"];

// Apply or reverse one transaction. Balances are stored in minor units to avoid float drift.
function applyBalance(accounts: Account[], transaction: Transaction, direction: 1 | -1): Account[] {
  const sourceDelta = transaction.type === "INCOME" ? 0 : -transaction.amountMinor;
  const destinationDelta = transaction.type === "EXPENSE" ? 0 : transaction.amountMinor;
  return accounts.map(account => {
    if (account.id === transaction.sourceAccountId) {
      return { ...account, currentBalanceMinor: account.currentBalanceMinor + sourceDelta * direction };
    }
    if (account.id === transaction.destinationAccountId) {
      return { ...account, currentBalanceMinor: account.currentBalanceMinor + destinationDelta * direction };
    }
    return account;
  });
}

export function removeAccountFromState(current: FinanceState, id: string, deleteTransactions: boolean): FinanceState {
  if (!current.accounts.some(account => account.id === id)) return current;
  if (!deleteTransactions) {
    // Keep the account record so past transactions can still display its name.
    return { ...current, accounts: current.accounts.map(account => account.id === id ? { ...account, archived: true } : account) };
  }
  const linked = current.transactions.filter(item => item.sourceAccountId === id || item.destinationAccountId === id);
  const remaining = current.transactions.filter(item => item.sourceAccountId !== id && item.destinationAccountId !== id);
  // Reverse linked transfers on surviving accounts before removing the account.
  const reversed = linked.reduce((accounts, transaction) => applyBalance(accounts, transaction, -1), current.accounts);
  return { transactions: remaining, accounts: reversed.filter(account => account.id !== id) };
}

const FinanceContext = createContext<Store | null>(null);

export function FinanceProvider({ children, uid }: { children: ReactNode; uid: string }) {
  const [state, setState] = useState<FinanceState>(initialState);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    localStorage.removeItem(storageKey);
    const unsubscribe = subscribeLedger(uid, next => {
      if (!active) return;
      setState(next);
      setReady(true);
      if (next.accounts.length === 0) void ensureCashWallet(uid).catch(cause => { if (active) { setError(`Account setup failed: ${cause.message}`); setReady(false); } });
    }, cause => { if (active) { setError(`Ledger sync failed: ${cause.message}`); setReady(false); } });
    return () => { active = false; unsubscribe(); };
  }, [uid]);

  const store = useMemo<Store>(() => ({
    ...state,
    addAccount: input => createCloudAccount(uid, input),
    addTransaction: input => addCloudTransaction(uid, input),
    updateAccount: (id, changes) => updateCloudAccount(uid, id, changes),
    setAccountBalance: (id, target) => {
      const account = state.accounts.find(item => item.id === id);
      if (!account) return Promise.reject(new Error("Account no longer exists."));
      return setCloudAccountBalance(uid, account, target);
    },
    updateTransaction: (id, changes, expectedVersion) => {
      const old = state.transactions.find(item => item.id === id);
      if (!old) return Promise.reject(new Error("Entry no longer exists."));
      if ((old.version ?? 1) !== (expectedVersion ?? 1)) return Promise.reject(new Error("This entry changed on another device. Reopen it before editing."));
      return updateCloudTransaction(uid, old, changes);
    },
    deleteTransaction: (id, expectedVersion) => {
      const old = state.transactions.find(item => item.id === id);
      if (!old) return Promise.reject(new Error("Entry no longer exists."));
      if ((old.version ?? 1) !== (expectedVersion ?? 1)) return Promise.reject(new Error("This entry changed on another device. Reopen it before deleting."));
      return deleteCloudTransaction(uid, old);
    },
    deleteAccount: async (id, deleteTransactions) => {
      const account = state.accounts.find(item => item.id === id);
      if (!account) throw new Error("Account no longer exists.");
      if (deleteTransactions) throw new Error("Permanent deletion is unavailable while cloud entries may be changing on another device. Archive the account to keep its history.");
      return updateCloudAccount(uid, id, { archived: true });
    },
    resetAll: async () => {
      const accounts = await getDocs(collection(db, "users", uid, "accounts"));
      const transactions = await getDocs(collection(db, "users", uid, "transactions"));
      if (accounts.size + transactions.size > 400) throw new Error("Too many records for one-step reset. Export a backup first.");
      await runTransaction(db, async tx => {
        const refs = [...accounts.docs, ...transactions.docs].map(item => item.ref);
        await Promise.all(refs.map(ref => tx.get(ref)));
        refs.forEach(ref => tx.delete(ref));
      });
      await ensureCashWallet(uid);
    },
  }), [state, uid]);

  if (!ready) return <main className="auth-shell"><section className="auth-panel">{error || "Loading ledger..."}</section></main>;
  return <FinanceContext.Provider value={store}>
    {error && <p role="alert" className="error">{error}</p>}
    {children}
  </FinanceContext.Provider>;
}
export function useFinance() {
  const store = useContext(FinanceContext);
  if (!store) throw new Error("useFinance must be used inside FinanceProvider");
  return store;
}

export function defaultPaymentModes(): PaymentMode[] {
  return paymentModeNames.map(name => ({ id: crypto.randomUUID(), name, enabled: true }));
}
