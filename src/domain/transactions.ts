export type TransactionType = "EXPENSE" | "INCOME" | "TRANSFER";
export type TransactionRecord = { id: string; type: TransactionType; amountMinor: number; sourceAccountId?: string; destinationAccountId?: string; category?: string; note: string; transactionDate: Date; scope: "personal" | "family" };
