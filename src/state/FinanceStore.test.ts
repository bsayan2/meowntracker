import { describe, expect, it, vi } from "vitest";
import { removeAccountFromState, type FinanceState } from "./FinanceStore";

vi.mock("../infra/firebase/firebase", () => ({ db: {} }));

const state: FinanceState = {
  accounts: [
    { id: "bank", name: "Bank", type: "bank", openingBalanceMinor: 0, currentBalanceMinor: 7000, paymentModes: [] },
    { id: "cash", name: "Cash", type: "cash", openingBalanceMinor: 0, currentBalanceMinor: 3000, paymentModes: [] },
  ],
  transactions: [
    { id: "transfer", type: "TRANSFER", amountMinor: 3000, sourceAccountId: "bank", destinationAccountId: "cash", note: "", date: "2026-12-19", scope: "personal" },
  ],
};

describe("account deletion", () => {
  it("keeps past transactions when removing an account from active use", () => {
    const next = removeAccountFromState(state, "bank", false);
    expect(next.transactions).toHaveLength(1);
    expect(next.accounts.find(account => account.id === "bank")?.archived).toBe(true);
    expect(next.accounts.find(account => account.id === "cash")?.currentBalanceMinor).toBe(3000);
  });

  it("removes linked transactions and reverses their effect on other accounts", () => {
    const next = removeAccountFromState(state, "bank", true);
    expect(next.transactions).toHaveLength(0);
    expect(next.accounts).toHaveLength(1);
    expect(next.accounts[0].currentBalanceMinor).toBe(0);
  });
});
