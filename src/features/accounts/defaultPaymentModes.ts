import type { PaymentMode } from "../../shared/models/finance";

const paymentModeNames = ["UPI", "Debit Card", "Credit Card"];

export function defaultPaymentModes(): PaymentMode[] {
  return paymentModeNames.map(name => ({ id: crypto.randomUUID(), name, enabled: true }));
}
