export type Schedule = {
  id: string;
  name: string;
  type: "EXPENSE" | "TRANSFER";
  amountMinor: number;
  sourceAccountId: string;
  destinationAccountId?: string;
  category?: string;
  subcategory?: string;
  paymentModeId?: string;
  scope: "personal" | "family";
  frequency: "daily" | "monthly" | "yearly";
  startDate: string;
  nextDueDate: string;
  lastProcessedDate?: string;
  active: boolean;
  timeZone: string;
};
