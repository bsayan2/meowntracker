import type { InputHTMLAttributes } from "react";
import { isNumericDraft } from "../amountInput";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { integer?: boolean };

/** Retain native range validation while excluding exponent/sign/letter input. */
export function NumericInput({ integer = false, onChange, onKeyDown, onPaste, ...props }: Props) {
  return <input {...props} type="number" inputMode={integer ? "numeric" : "decimal"}
    onChange={event => { if (isNumericDraft(event.target.value, integer)) onChange?.(event); }}
    onKeyDown={event => {
      onKeyDown?.(event);
      if (!event.ctrlKey && !event.metaKey && !event.altKey && event.key.length === 1 &&
        !(integer ? /\d/ : /[\d.]/).test(event.key)) event.preventDefault();
    }}
    onPaste={event => {
      onPaste?.(event);
      if (!isNumericDraft(event.clipboardData.getData("text"), integer)) event.preventDefault();
    }} />;
}
