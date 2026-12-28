import { useId, useState, type KeyboardEvent } from "react";
import { Calculator } from "lucide-react";
import { evaluateAmountExpression } from "./calculator";
import { rupees } from "../../shared/formatMoney";
import { AmountInput } from "../../shared/ui/AmountInput";
import "./amount-calculator.css";

const keys = ["7", "8", "9", "÷", "4", "5", "6", "×", "1", "2", "3", "−", "C", "0", "=", "+"];

export function AmountCalculator({ value, onChange, className = "", label = "Amount (INR)", quickAmounts = false }: { value: string; onChange: (value: string) => void; className?: string; label?: string; quickAmounts?: boolean }) {
  const [open, setOpen] = useState(false);
  const inputId = useId();
  const result = evaluateAmountExpression(value);
  const hasExpression = /[+*/×÷−-]/.test(value.slice(1)) || value.includes("%");

  function calculate() {
    if (result !== null) onChange(String(result));
  }
  function press(key: string) {
    if (key === "C") { onChange(""); return; }
    if (key === "=") { calculate(); return; }
    onChange(value + ({ "×": "*", "÷": "/", "−": "-" }[key] || key));
  }
  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") { event.preventDefault(); calculate(); }
  }

  return <div className={"amount-calculator " + className}>
    <div className="amount-calculator-heading"><label htmlFor={inputId}>{label}</label><button type="button" aria-expanded={open} onClick={() => setOpen(!open)}><Calculator size={15}/> Calc</button></div>
    <div className="amount-calculator-input"><b>₹</b><AmountInput expressions id={inputId} aria-label="Transaction amount" value={value} onChange={onChange} onKeyDown={handleKeyDown} placeholder="e.g. 180 + 240" /></div>
    <p className="amount-calculator-preview">{hasExpression ? result === null ? "Finish expression to calculate…" : `${value} = ${rupees(Math.round(result * 100))}` : "Type 180 + 240 or tap Calc to total multiple items"}</p>
    {open && <div className="amount-calculator-pad">{keys.map(key => <button type="button" key={key} className={key === "=" ? "equals" : key === "C" ? "clear" : key === "+" ? "plus" : ""} onClick={() => press(key)}>{key}</button>)}</div>}
    {quickAmounts && <div className="quick-amounts">{[100, 500, 1000].map(amount => <button type="button" key={amount} onClick={() => onChange(String((result || 0) + amount))}>+₹{amount.toLocaleString("en-IN")}</button>)}</div>}
  </div>;
}
