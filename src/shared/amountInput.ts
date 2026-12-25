export function isNumericDraft(value: string, integer = false): boolean {
  return integer ? /^\d*$/.test(value) : /^\d*(?:\.\d{0,2})?$/.test(value);
}

export function isAmountDraft(value: string, expressions = false): boolean {
  const raw = value.replaceAll(",", "");
  return expressions ? /^[\d\s.+\-*/()%×÷−]*$/.test(raw) : isNumericDraft(raw);
}

/** Group each numeric operand without rounding decimals or evaluating a draft. */
export function formatAmountInput(value: string): string {
  return value.replaceAll(",", "").replace(/(?:\d+(?:\.\d*)?|\.\d+)/g, number => {
    const [integer, fraction] = number.split(".");
    const grouped = integer.length <= 3 ? integer : integer.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + integer.slice(-3);
    return grouped + (fraction === undefined ? "" : "." + fraction);
  });
}

/** Translate a caret offset in the raw value into its grouped display. */
export function amountCaretOffset(display: string, rawOffset: number): number {
  let index = 0;
  let count = 0;
  while (index < display.length && count < rawOffset) {
    if (display[index] !== ",") count++;
    index++;
  }
  return index;
}
