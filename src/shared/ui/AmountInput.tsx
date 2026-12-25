import { useLayoutEffect, useRef, type InputHTMLAttributes } from "react";
import { amountCaretOffset, formatAmountInput, isAmountDraft } from "../amountInput";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type"> & {
  value: string;
  onChange: (value: string) => void;
  expressions?: boolean;
};

/** Keep form state ungrouped so existing validation and paise conversion apply. */
export function AmountInput({ value, onChange, onKeyDown, expressions = false, ...props }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  const display = formatAmountInput(value);
  useLayoutEffect(() => {
    if (caret.current !== null && input.current) {
      const position = amountCaretOffset(display, caret.current);
      input.current.setSelectionRange(position, position);
      caret.current = null;
    }
  });
  return <input {...props} ref={input} type="text" inputMode="decimal" value={display}
    onChange={event => {
      const next = event.target.value;
      if (!isAmountDraft(next, expressions)) return;
      caret.current = next.slice(0, event.target.selectionStart ?? next.length).replaceAll(",", "").length;
      onChange(next.replaceAll(",", ""));
    }}
    onKeyDown={event => {
      onKeyDown?.(event);
      if (event.defaultPrevented) return;
      const element = event.currentTarget;
      const start = element.selectionStart ?? 0;
      if (start !== element.selectionEnd) return;
      // Delete the adjacent digit as well as its separator, rather than
      // allowing formatting to immediately put a deleted comma back.
      const backspace = event.key === "Backspace" && display[start - 1] === ",";
      const forward = event.key === "Delete" && display[start] === ",";
      if (!backspace && !forward) return;
      event.preventDefault();
      const raw = display.replaceAll(",", "");
      const offset = display.slice(0, start).replaceAll(",", "").length;
      const removeAt = backspace ? offset - 1 : offset;
      caret.current = removeAt;
      onChange(raw.slice(0, removeAt) + raw.slice(removeAt + 1));
    }} />;
}
