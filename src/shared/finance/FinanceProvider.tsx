import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { addCloudTransaction, createCloudAccount, deleteCloudTransaction, ensureCashWallet, resetCloudLedger, setCloudAccountBalance, subscribeLedger, updateCloudAccount, updateCloudTransaction } from "../firebase/ledger";
import type { Account, FinanceState, Transaction } from "../models/finance";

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

const FinanceContext = createContext<Store | null>(null);

export function FinanceProvider({ children, uid, readOnly = false }: { children: ReactNode; uid: string; readOnly?: boolean }) {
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
      if (!readOnly && next.accounts.length === 0) void ensureCashWallet(uid).catch(cause => { if (active) { setError(`Account setup failed: ${cause.message}`); setReady(false); } });
    }, cause => { if (active) { setError(`Ledger sync failed: ${cause.message}`); setReady(false); } });
    return () => { active = false; unsubscribe(); };
  }, [uid, readOnly]);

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
    resetAll: () => resetCloudLedger(uid),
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
