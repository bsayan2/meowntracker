import { AppSelect } from "../../shared/ui/AppSelect";
import { AmountInput } from "../../shared/ui/AmountInput";
import { useState, type FormEvent } from "react";
import { ArrowLeft, Landmark, Wallet, X } from "lucide-react";
import { useFinance } from "../../shared/finance/FinanceProvider";
import { defaultPaymentModes } from "./defaultPaymentModes";
import type { Account, PaymentMode } from "../../shared/models/finance";
import { rupees } from "../../shared/formatMoney";

export function AccountDetailScreen({ account, onBack }: { account?: Account; onBack: () => void }) {
  const { addAccount, updateAccount, setAccountBalance, deleteAccount, transactions } = useFinance();
  const [name, setName] = useState(account?.name || "");
  const [type, setType] = useState<Account["type"]>(account?.type || "bank");
  const [balance, setBalance] = useState(account ? (account.currentBalanceMinor / 100).toFixed(2) : "");
  const [modes, setModes] = useState<PaymentMode[]>(account?.paymentModes || defaultPaymentModes().map((mode, index) => ({ ...mode, enabled: index === 0 })));
  const [newMode, setNewMode] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const linkedCount = account ? transactions.filter(item => item.sourceAccountId === account.id || item.destinationAccountId === account.id).length : 0;
  const amountMinor = Math.round(Number(balance || 0) * 100);
  const difference = Number.isFinite(amountMinor) ? amountMinor - (account?.currentBalanceMinor || 0) : 0;

  function addMode() {
    const value = newMode.trim();
    if (value && !modes.some(mode => mode.name.toLowerCase() === value.toLowerCase())) {
      setModes([...modes, { id: crypto.randomUUID(), name: value, enabled: true }]);
      setNewMode("");
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const nextName = name.trim();
    if (!nextName) { setError("Enter an account name."); return; }
    if (type !== "credit_card" && (!/^\d+(?:\.\d{1,2})?$/.test(balance.trim() || "0") || !Number.isSafeInteger(amountMinor))) {
      setError("Enter a valid balance with up to two decimal places."); return;
    }
    const pendingMode = newMode.trim();
    const nextModes = pendingMode && !modes.some(mode => mode.name.toLowerCase() === pendingMode.toLowerCase())
      ? [...modes, { id: crypto.randomUUID(), name: pendingMode, enabled: true }] : modes;
    setSaving(true);
    try {
      if (account) {
        await updateAccount(account.id, { name: nextName, paymentModes: type === "investment" ? [] : nextModes });
        if (type !== "credit_card" && amountMinor !== account.currentBalanceMinor) await setAccountBalance(account.id, amountMinor);
      } else {
        await addAccount({ name: nextName, type, openingBalanceMinor: type === "credit_card" ? 0 : amountMinor, paymentModes: type === "investment" ? [] : type === "cash" ? [{ id: "cash", name: "Cash", enabled: true }] : nextModes });
      }
      onBack();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save account."); }
    finally { setSaving(false); }
  }

  async function remove() {
    if (!account) return;
    setSaving(true);
    try { await deleteAccount(account.id, false); onBack(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not delete account."); }
    finally { setSaving(false); }
  }

  return <section className="account-detail">
    <header className="account-detail-header"><button type="button" aria-label="Back" disabled={saving} onClick={onBack}><ArrowLeft size={20} aria-hidden="true" /></button><div><span>ACCOUNTS</span><h1>{account ? "Edit account" : "Add account"}</h1></div></header>
    <div className="account-detail-summary"><div className="account-symbol">{type === "cash" ? <Wallet size={24}/> : <Landmark size={24}/>}</div><div><strong>{name.trim() || "New account"}</strong><small>{type.replace("_", " ")}</small></div><b>{rupees(account?.currentBalanceMinor ?? (Number.isSafeInteger(amountMinor) ? amountMinor : 0))}</b></div>
    <form className="account-detail-form" onSubmit={save}>
      <label>Account name<input required value={name} onChange={event => { setName(event.target.value); setError(""); }} placeholder={type === "investment" ? "e.g. Long-term investments" : "e.g. Everyday account"}/></label>
      {!account && <label>Account type<AppSelect aria-label="Account type" value={type} onChange={event => { setType(event.target.value as Account["type"]); setError(""); }}><option value="bank">Bank account</option><option value="credit_card">Credit card</option><option value="cash">Cash Wallet</option><option value="investment">Investment</option></AppSelect></label>}
      {type === "credit_card" ? <p className="account-detail-note">Credit card balance updates through transactions.</p> : <label>{type === "investment" ? account ? "Current invested value (INR)" : "Opening invested value (INR)" : account ? "Current balance (INR)" : "Opening balance (INR)"}<AmountInput required={!!account} value={balance} onChange={value => { setBalance(value); setError(""); }} placeholder="0"/></label>}
      {type === "investment" && <p className="account-detail-note">Investment value is tracked separately from money available for payments. Use transfers to move money in or out.</p>}
      {account && type !== "credit_card" && difference !== 0 && <p className="account-adjustment-preview">{rupees(Math.abs(difference))} will be added as {difference > 0 ? "income" : "expense"} with the description “Balance adjustment”.</p>}
      {type !== "cash" && type !== "investment" && <section className="account-detail-modes"><h2>Payment modes</h2><p>Active modes appear when adding transactions from this account.</p><div className="account-mode-row">{modes.map(mode => <span className={mode.enabled ? "account-mode active" : "account-mode"} key={mode.id}><button type="button" aria-pressed={mode.enabled} onClick={() => setModes(modes.map(item => item.id === mode.id ? { ...item, enabled: !item.enabled } : item))}>{mode.enabled ? "✓ " : "○ "}{mode.name}</button><button type="button" aria-label={"Remove " + mode.name} onClick={() => setModes(modes.filter(item => item.id !== mode.id))}><X size={13}/></button></span>)}</div><div className="account-add-mode"><input aria-label="New payment mode" value={newMode} onChange={event => setNewMode(event.target.value)} placeholder="+ Add payment mode"/><button type="button" onClick={addMode}>Add</button></div></section>}
      {error && <p className="account-detail-error" role="alert">{error}</p>}
      {account && deleteOpen && <section className="account-delete-panel" aria-label="Archive account"><h2>Archive {account.name}?</h2><p>{linkedCount} linked transaction{linkedCount === 1 ? "" : "s"} will remain in history. The account will no longer be available for new entries.</p><div><button type="button" onClick={() => setDeleteOpen(false)}>Cancel</button><button type="button" className="account-delete-confirm-button" disabled={saving} onClick={() => void remove()}>{saving ? "Archiving..." : "Archive account"}</button></div></section>}
      {!deleteOpen && <div className="account-detail-actions">{account && <button type="button" className="account-delete-button" onClick={() => setDeleteOpen(true)}>Archive account</button>}<button type="button" onClick={onBack}>Cancel</button><button type="submit" disabled={saving}>{saving ? "Saving..." : account ? "Save changes" : "Save account"}</button></div>}
    </form>
  </section>;
}
