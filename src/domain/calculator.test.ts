import { describe, expect, it } from "vitest";
import { evaluateAmountExpression } from "./calculator";

describe("transaction amount calculator", () => {
  it("adds item amounts and respects operator precedence", () => {
    expect(evaluateAmountExpression("180 + 240 + 60")).toBe(480);
    expect(evaluateAmountExpression("100 + 20 * 2")).toBe(140);
    expect(evaluateAmountExpression("(100 + 20) * 2")).toBe(240);
  });

  it("handles decimals, division, and percentages", () => {
    expect(evaluateAmountExpression("12.50 + 2.25")).toBe(14.75);
    expect(evaluateAmountExpression("100 ÷ 4")).toBe(25);
    expect(evaluateAmountExpression("200 * 10%")).toBe(20);
  });

  it("rejects incomplete or unsafe expressions", () => {
    expect(evaluateAmountExpression("180 +")).toBeNull();
    expect(evaluateAmountExpression("10 / 0")).toBeNull();
    expect(evaluateAmountExpression("alert(1)")).toBeNull();
  });
});
