import { describe, expect, it } from "vitest";
import { balanceAdjustment, balanceOf, prepareLegacyLedger, validateTransaction } from "./ledger";
import type { Account, FinanceState, Transaction } from "../state/FinanceStore";

const bank: Account = { id: "bank", name: "Bank", type: "bank", openingBalanceMinor: 10000, currentBalanceMinor: 10000, paymentModes: [] };
const cash: Account = { ...bank, id: "cash", name: "Cash", openingBalanceMinor: 0, currentBalanceMinor: 0 };
const investment: Account = { ...bank, id: "investment", name: "Investment", type: "investment", openingBalanceMinor: 0, currentBalanceMinor: 0, paymentModes: [{ id: "legacy", name: "Legacy mode", enabled: true }] };
const transfer: Transaction = { id: "t", type: "TRANSFER", amountMinor: 2500, sourceAccountId: "bank", destinationAccountId: "cash", note: "", date: "2026-12-20", scope: "family" };

describe("ledger balances", () => {
  it("conserves a transfer and excludes it from income and spending", () => {
    expect(balanceOf(bank, [transfer])).toBe(7500);
    expect(balanceOf(cash, [transfer])).toBe(2500);
    validateTransaction(transfer, [bank, cash]);
  });
  it("rejects a same-account transfer", () => {
    expect(() => validateTransaction({ ...transfer, destinationAccountId: "bank" }, [bank, cash])).toThrow();
  });
  it("keeps investment accounts out of expense payments while allowing transfers", () => {
    expect(() => validateTransaction({ ...transfer, type: "EXPENSE", sourceAccountId: "investment", destinationAccountId: undefined, paymentModeId: "legacy" }, [investment])).toThrow(/Investment accounts cannot pay expenses/);
    expect(() => validateTransaction({ ...transfer, destinationAccountId: "investment" }, [bank, investment])).not.toThrow();
    expect(() => validateTransaction({ ...transfer, sourceAccountId: "investment", destinationAccountId: "bank" }, [bank, investment])).not.toThrow();
  });
  it("records a later balance change as income or expense, and skips a zero change", () => {
    expect(balanceAdjustment("bank", 10000, 7500, "2026-12-20")?.type).toBe("EXPENSE");
    expect(balanceAdjustment("bank", 10000, 12500, "2026-12-20")?.amountMinor).toBe(2500);
    expect(balanceAdjustment("bank", 10000, 10000, "2026-12-20")).toBeNull();
  });
  it("converts a legacy opening entry to an opening balance", () => {
    const old: FinanceState = { accounts: [{ ...bank }], transactions: [{ id: "o", type: "INCOME", amountMinor: 10000, destinationAccountId: "bank", category: "Opening balance", note: "Opening balance", date: "2026-12-20", scope: "personal" }] };
    const next = prepareLegacyLedger(old);
    expect(next.transactions).toHaveLength(0);
    expect(next.accounts[0].openingBalanceMinor).toBe(10000);
    expect(next.accounts[0].currentBalanceMinor).toBe(10000);
  });
  it("preserves the final balance and a later adjustment entry", () => {
    const old: FinanceState = { accounts: [{ ...bank, openingBalanceMinor: 20000, currentBalanceMinor: 20000 }], transactions: [
      { id: "o", type: "INCOME", amountMinor: 10000, destinationAccountId: "bank", category: "Opening balance", note: "Opening balance", date: "2026-12-20", scope: "personal" },
      { id: "a", type: "INCOME", amountMinor: 10000, destinationAccountId: "bank", category: "Balance adjustment", note: "Opening balance adjustment", date: "2026-12-21", scope: "personal" },
    ] };
    const next = prepareLegacyLedger(old);
    expect(next.accounts[0].openingBalanceMinor).toBe(10000);
    expect(next.accounts[0].currentBalanceMinor).toBe(20000);
    expect(next.transactions.map(item => item.id)).toEqual(["a"]);
  });
});
