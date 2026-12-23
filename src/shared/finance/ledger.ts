import type { Account, FinanceState, Transaction } from "../models/finance";
import { normalizeEventAllocation } from "./events";

export function balanceOf(account: Account, transactions: Transaction[]): number {
  return transactions.reduce((balance, transaction) => {
    if (transaction.sourceAccountId === account.id && transaction.type !== "INCOME") balance -= transaction.amountMinor;
    if (transaction.destinationAccountId === account.id && transaction.type !== "EXPENSE") balance += transaction.amountMinor;
    return balance;
  }, account.openingBalanceMinor);
}

export function withBalances(accounts: Account[], transactions: Transaction[]): FinanceState {
  return { accounts: accounts.map(account => ({ ...account, currentBalanceMinor: balanceOf(account, transactions) })), transactions };
}

export function validateTransaction(transaction: Omit<Transaction, "id">, accounts: Account[]): void {
  if (!Number.isSafeInteger(transaction.amountMinor) || transaction.amountMinor <= 0) throw new Error("Amount must be positive integer paise.");
  normalizeEventAllocation(transaction);
  if (!Number.isFinite(Date.parse(transaction.date))) throw new Error("Choose a valid transaction date.");
  if (transaction.scope !== "personal" && transaction.scope !== "family") throw new Error("Choose Personal or Family.");
  const source = accounts.find(account => account.id === transaction.sourceAccountId && !account.archived);
  const destination = accounts.find(account => account.id === transaction.destinationAccountId && !account.archived);
  if (transaction.type === "EXPENSE" && (!source || transaction.destinationAccountId)) throw new Error("Choose one active source account.");
  if (transaction.type === "EXPENSE" && source?.type === "investment" && !(transaction.category === "Balance adjustment" && transaction.note === "Balance adjustment")) throw new Error("Investment accounts cannot pay expenses. Transfer funds to a bank or cash account first.");
  if (transaction.type === "INCOME" && (!destination || transaction.sourceAccountId)) throw new Error("Choose one active receiving account.");
  if (transaction.type === "TRANSFER" && (!source || !destination || source.id === destination.id)) throw new Error("Choose two different active accounts.");
  if (!["EXPENSE", "INCOME", "TRANSFER"].includes(transaction.type)) throw new Error("Invalid transaction type.");
}

export function balanceAdjustment(accountId: string, current: number, target: number, date: string): Omit<Transaction, "id"> | null {
  if (!Number.isSafeInteger(current) || !Number.isSafeInteger(target) || target < 0) throw new Error("Enter a valid balance.");
  const delta = target - current;
  if (!delta) return null;
  return {
    type: delta > 0 ? "INCOME" : "EXPENSE", amountMinor: Math.abs(delta),
    ...(delta > 0 ? { destinationAccountId: accountId } : { sourceAccountId: accountId }),
    category: "Balance adjustment", note: "Balance adjustment", date, scope: "personal",
  };
}

export function prepareLegacyLedger(state: FinanceState): FinanceState {
  const openings = state.transactions.filter(transaction => transaction.category === "Opening balance" && transaction.note === "Opening balance");
  const transactions = state.transactions.filter(transaction => !openings.includes(transaction));
  const accounts = state.accounts.map(account => {
    const effects = balanceOf({ ...account, openingBalanceMinor: 0 }, transactions);
    return { ...account, openingBalanceMinor: account.currentBalanceMinor - effects };
  });
  return withBalances(accounts, transactions);
}

function applyBalance(accounts: Account[], transaction: Transaction, direction: 1 | -1): Account[] {
  const sourceDelta = transaction.type === "INCOME" ? 0 : -transaction.amountMinor;
  const destinationDelta = transaction.type === "EXPENSE" ? 0 : transaction.amountMinor;
  return accounts.map(account => {
    if (account.id === transaction.sourceAccountId) return { ...account, currentBalanceMinor: account.currentBalanceMinor + sourceDelta * direction };
    if (account.id === transaction.destinationAccountId) return { ...account, currentBalanceMinor: account.currentBalanceMinor + destinationDelta * direction };
    return account;
  });
}

export function removeAccountFromState(current: FinanceState, id: string, deleteTransactions: boolean): FinanceState {
  if (!current.accounts.some(account => account.id === id)) return current;
  if (!deleteTransactions) return { ...current, accounts: current.accounts.map(account => account.id === id ? { ...account, archived: true } : account) };
  const linked = current.transactions.filter(item => item.sourceAccountId === id || item.destinationAccountId === id);
  const remaining = current.transactions.filter(item => item.sourceAccountId !== id && item.destinationAccountId !== id);
  const reversed = linked.reduce((accounts, transaction) => applyBalance(accounts, transaction, -1), current.accounts);
  return { transactions: remaining, accounts: reversed.filter(account => account.id !== id) };
}
