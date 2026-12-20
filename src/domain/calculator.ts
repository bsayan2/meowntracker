/** Evaluates a small arithmetic expression without executing JavaScript. */
export function evaluateAmountExpression(input: string): number | null {
  const source = input.replaceAll("×", "*").replaceAll("÷", "/").replaceAll("−", "-").replaceAll(",", "");
  if (!source.trim() || source.length > 120 || /[^\d\s.+\-*/()%]/.test(source)) return null;
  let index = 0;
  const skip = () => { while (/\s/.test(source[index] || "")) index++; };
  const primary = (): number => {
    skip();
    let value: number;
    if (source[index] === "(") {
      index++;
      value = expression();
      skip();
      if (source[index++] !== ")") throw new Error("Missing closing parenthesis");
    } else {
      const match = /^(?:\d+(?:\.\d*)?|\.\d+)/.exec(source.slice(index));
      if (!match) throw new Error("Expected a number");
      index += match[0].length;
      value = Number(match[0]);
    }
    skip();
    if (source[index] === "%") { index++; value /= 100; }
    return value;
  };
  const unary = (): number => {
    skip();
    if (source[index] === "+") { index++; return unary(); }
    if (source[index] === "-") { index++; return -unary(); }
    return primary();
  };
  const term = (): number => {
    let value = unary();
    while (true) {
      skip();
      const operator = source[index];
      if (operator !== "*" && operator !== "/") return value;
      index++;
      const next = unary();
      value = operator === "*" ? value * next : value / next;
    }
  };
  const expression = (): number => {
    let value = term();
    while (true) {
      skip();
      const operator = source[index];
      if (operator !== "+" && operator !== "-") return value;
      index++;
      const next = term();
      value = operator === "+" ? value + next : value - next;
    }
  };
  try {
    const value = expression();
    skip();
    if (index !== source.length || !Number.isFinite(value)) return null;
    const minor = Math.round(value * 100);
    return Number.isSafeInteger(minor) ? minor / 100 : null;
  } catch {
    return null;
  }
}
