export type RecurringBill = {
  id: string;
  name: string;
  amount: number;
  cadence: string;
  active: boolean;
  due?: string;
  paid?: boolean;
  paidMonth?: string;
  accountId?: string;
  modeId?: string;
  subcategory?: string;
  autopay?: boolean;
};
