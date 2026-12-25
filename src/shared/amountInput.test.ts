import { describe, expect, it } from "vitest";
import { amountCaretOffset, formatAmountInput, isAmountDraft, isNumericDraft } from "./amountInput";
import { evaluateAmountExpression } from "../features/transactions/calculator";

describe("Indian amount entry", () => {
  it("rejects letters, mixed pasted values, exponents and signs in balances", () => {
    for (const value of ["asdasd", "100abc", "1e5", "-100", "+10", "12.3.4", "10.123", "100 + 20"]) {
      expect(isAmountDraft(value)).toBe(false);
    }
    for (const value of ["", "100", "1,00,000.50", "0.", ".5"]) expect(isAmountDraft(value)).toBe(true);
  });
  it("allows calculator math but never letters", () => {
    expect(isAmountDraft("1,00,000 + (20 × 5%)", true)).toBe(true);
    expect(isAmountDraft("100abc + 20", true)).toBe(false);
    expect(isAmountDraft("1e5", true)).toBe(false);
  });
  it("requires whole numbers for days", () => {
    expect(isNumericDraft("28", true)).toBe(true);
    expect(isNumericDraft("2.5", true)).toBe(false);
    expect(isNumericDraft("2e1", true)).toBe(false);
  });
  it.each([
    ["", ""], ["100", "100"], ["1000", "1,000"], ["100000", "1,00,000"],
    ["10000000", "1,00,00,000"], ["122430100", "12,24,30,100"],
    ["122430100.50", "12,24,30,100.50"], ["1000.", "1,000."],
    [".50", ".50"], [".5000", ".5000"], ["-10000.05", "-10,000.05"], ["12,24,30,100", "12,24,30,100"],
    ["100000 + (25000 * 2)", "1,00,000 + (25,000 * 2)"],
  ])("formats %s as %s without changing the draft", (input, expected) => {
    expect(formatAmountInput(input)).toBe(expected);
  });
  it("preserves calculator results", () => {
    const expression = "122430100.50 + 1000 / 2";
    expect(evaluateAmountExpression(formatAmountInput(expression))).toBe(evaluateAmountExpression(expression));
  });
  it("maps a caret by digits while commas appear or disappear", () => {
    expect(amountCaretOffset("1,00,000.50", 4)).toBe(6);
    expect(amountCaretOffset("1,000", 4)).toBe(5);
    expect(amountCaretOffset("100", 2)).toBe(2);
  });
});
