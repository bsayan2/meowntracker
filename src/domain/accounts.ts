export type AccountType = "bank" | "cash" | "wallet" | "credit_card" | "loan" | "investment";
export type AccountVisibility = "private" | "shared";
export type PaymentMode = { id: string; name: string; enabled: boolean };
export type AccountRecord = {
  id: string;
  name: string;
  type: AccountType;
  currency: "INR";
  openingBalanceMinor: number;
  currentBalanceMinor: number;
  visibility: AccountVisibility;
  ownerUid: string;
  includeInNetWorth: boolean;
  paymentModes: PaymentMode[];
};
