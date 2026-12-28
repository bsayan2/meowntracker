export type PaymentMode = { id: string; name: string; enabled: boolean };

export type Account = {
  id: string;
  name: string;
  type: "bank" | "cash" | "credit_card" | "investment";
  openingBalanceMinor: number;
  currentBalanceMinor: number;
  paymentModes: PaymentMode[];
  archived?: boolean;
  /** Creation time in milliseconds; older accounts may not have one. */
  createdAt?: number;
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
  eventId?: string;
  /** Allocated spending in integer paise, in the same unit as amountMinor. */
  eventAmount?: number;
  note: string;
  date: string;
  /** Server creation time in milliseconds, independent of the selected transaction date. */
  createdAt?: number;
  scope: "personal" | "family";
  version?: number;
  scheduleId?: string;
  scheduledFor?: string;
  processedAt?: string;
};

export type FinanceState = { accounts: Account[]; transactions: Transaction[] };
