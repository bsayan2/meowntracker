import type { Account } from "../../shared/models/finance";

const groups = [
  { type: "bank", title: "Bank Accounts" },
  { type: "cash", title: "Cash Wallets" },
  { type: "credit_card", title: "Credit Cards" },
  { type: "investment", title: "Investments" },
] as const;

export function groupAccounts(accounts: Account[]) {
  // Undated legacy accounts precede new ones. IDs keep legacy and tied
  // entries stable across snapshots without changing order on rename/edit.
  const ordered = accounts.filter(account => !account.archived).sort((a, b) =>
    (a.createdAt ?? 0) - (b.createdAt ?? 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
  return groups.map(group => ({ ...group, accounts: ordered.filter(account => account.type === group.type) }))
    .filter(group => group.accounts.length > 0);
}
