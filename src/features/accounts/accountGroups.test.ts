import { describe, expect, it } from "vitest";
import type { Account } from "../../shared/models/finance";
import { groupAccounts } from "./accountGroups";

const account = (id: string, type: Account["type"], createdAt?: number): Account => ({
  id, type, name: id, createdAt, openingBalanceMinor: 0, currentBalanceMinor: 0, paymentModes: [],
});

describe("account groups", () => {
  it("groups types and orders each oldest first regardless of snapshot order", () => {
    const input = [account("new", "bank", 200), account("investment", "investment", 50), account("old", "bank", 100), account("cash", "cash", 20), account("credit", "credit_card", 30)];
    expect(groupAccounts(input).map(group => [group.title, group.accounts.map(item => item.id)])).toEqual([
      ["Bank Accounts", ["old", "new"]], ["Cash Wallets", ["cash"]], ["Credit Cards", ["credit"]], ["Investments", ["investment"]],
    ]);
    expect(input[0].id).toBe("new");
  });
  it("keeps legacy entries and timestamp ties deterministic across snapshots and edits", () => {
    const input = [account("z", "bank", 100), account("legacy-b", "bank"), account("a", "bank", 100), account("legacy-a", "bank")];
    const ids = (items: Account[]) => groupAccounts(items)[0].accounts.map(item => item.id);
    expect(ids(input)).toEqual(["legacy-a", "legacy-b", "a", "z"]);
    expect(ids([...input].reverse().map(item => ({ ...item, name: "Renamed", currentBalanceMinor: 500 })))).toEqual(ids(input));
  });
  it("omits archived accounts and empty groups", () => {
    expect(groupAccounts([{ ...account("hidden", "bank"), archived: true }])).toEqual([]);
    expect(groupAccounts([])).toEqual([]);
  });
});
