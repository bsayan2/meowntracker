import { describe, expect, it } from "vitest";
import { nextOccurrence, occurrenceId, scheduledEntry } from "./recurrence";
import type { Schedule } from "../../shared/models/schedule";
import { balanceOf, validateTransaction } from "../../shared/finance/ledger";
import type { Account } from "../../shared/models/finance";

const monthly: Schedule = {
  id: "schedule", name: "Invest", type: "TRANSFER", amountMinor: 500000,
  sourceAccountId: "bank", destinationAccountId: "investment", scope: "personal",
  frequency: "monthly", startDate: "2027-01-31", nextDueDate: "2027-01-31", active: true,
  timeZone: "Asia/Kolkata",
};

describe("schedule recurrence", () => {
  it("keeps the original monthly day after a short month", () => {
    expect(nextOccurrence(monthly, "2027-01-31")).toBe("2027-02-28");
    expect(nextOccurrence(monthly, "2027-02-28")).toBe("2027-03-31");
  });
  it("handles leap years for yearly schedules", () => {
    const yearly = { ...monthly, frequency: "yearly" as const, startDate: "2024-02-29" };
    expect(nextOccurrence(yearly, "2024-02-29")).toBe("2025-02-28");
    expect(nextOccurrence(yearly, "2027-02-28")).toBe("2028-02-29");
  });
  it("uses a stable ID for one occurrence", () => {
    expect(occurrenceId("schedule", "2027-02-28")).toBe("schedule_2027-02-28");
  });
  it("records investment contributions as transfers and insurance as spending", () => {
    const bank: Account = { id: "bank", name: "Bank", type: "bank", openingBalanceMinor: 1000000, currentBalanceMinor: 1000000, paymentModes: [] };
    const investment: Account = { ...bank, id: "investment", type: "investment", openingBalanceMinor: 0, currentBalanceMinor: 0 };
    const contribution = scheduledEntry(monthly, "2027-01-31", "2027-02-01T10:00:00Z");
    validateTransaction(contribution, [bank, investment]);
    expect(balanceOf(bank, [{ ...contribution, id: "one" }])).toBe(500000);
    expect(balanceOf(investment, [{ ...contribution, id: "one" }])).toBe(500000);
    expect(contribution.scheduledFor).toBe("2027-01-31");
    const insurance = scheduledEntry({ ...monthly, type: "EXPENSE", category: "Insurance", destinationAccountId: undefined }, "2027-01-31", "2027-02-01T10:00:00Z");
    validateTransaction(insurance, [bank]);
    expect(balanceOf(bank, [{ ...insurance, id: "two" }])).toBe(500000);
    expect(insurance.destinationAccountId).toBeUndefined();
  });
});
