import { parseISO } from "date-fns";
import { localDay } from "../../shared/finance/monthEntries";
import { AppSelect } from "../../shared/ui/AppSelect";
import ToggleButton from "@mui/material/ToggleButton";
import { ArrowLeft } from "lucide-react";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import { useState } from "react";
import { evaluateAmountExpression } from "./calculator";
import type { TxType } from "../../shared/models/finance";
import { useFinance } from "../../shared/finance/FinanceProvider";
import type { Account, Transaction } from "../../shared/models/finance";
import { categoryImages, type Preferences, type Space } from "../../shared/models/preferences";
import { AmountCalculator } from "./AmountCalculator";
import { EventAllocation } from "./EventAllocation";
import { normalizeEventAllocation } from "../../shared/finance/events";

type Props = {
  prefs: Preferences;
  accounts: Account[];
  onBack: () => void;
  transaction?: Transaction;
  initialType?: TxType;
  initialCategory?: string;
  initialSpace?: Space;
};

function localDate() {
  const date = new Date();
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

export function TransactionDetailScreen({ transaction, accounts, onBack, prefs, initialType, initialCategory, initialSpace = "personal" }: Props) {
  const { addTransaction, updateTransaction, deleteTransaction } = useFinance();
  const firstAccount = accounts.find(account => !account.archived && account.type !== "investment" && account.paymentModes.some(mode => mode.enabled));
  const startingType = transaction?.type || initialType || "EXPENSE";
  const expenseNames = Object.keys(prefs.expenses);
  const startingCategory = transaction?.category || (startingType === "INCOME" ? prefs.incomes[0] : initialCategory || expenseNames[0]);
  const [type, setType] = useState<TxType>(startingType);
  const [destination, setDestination] = useState(transaction?.destinationAccountId || "");
  const [mode, setMode] = useState(transaction?.paymentModeId || (startingType === "EXPENSE" ? firstAccount?.paymentModes.find(item => item.enabled)?.id || "" : ""));
  const [amount, setAmount] = useState(transaction ? String(transaction.amountMinor / 100) : "");
  const [note, setNote] = useState(transaction?.note || "");
  const [category, setCategory] = useState(startingCategory);
  const [subcategory, setSubcategory] = useState(transaction?.subcategory || (startingType === "INCOME" ? prefs.incomeSubs?.[startingCategory]?.[0] : prefs.expenses[startingCategory]?.[0]) || "");
  const [accountId, setAccountId] = useState(transaction ? (transaction.type === "INCOME" ? transaction.destinationAccountId || "" : transaction.sourceAccountId || "") : startingType === "INCOME" ? "" : firstAccount?.id || "");
  const [date, setDate] = useState(transaction ? localDay(parseISO(transaction.date)) : localDate);
  const [scope, setScope] = useState<Space>(transaction?.scope || initialSpace);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [eventId, setEventId] = useState(transaction?.eventId || "");
  const [eventAmount, setEventAmount] = useState(transaction?.eventAmount !== undefined && transaction.eventAmount !== transaction.amountMinor ? String(transaction.eventAmount / 100) : "");
  const selectedAccount = accounts.find(account => account.id === accountId);
  const activeModes = selectedAccount?.type === "investment" ? [] : selectedAccount?.paymentModes.filter(item => item.enabled) || [];

  function selectType(nextType: TxType) {
    setType(nextType);
    if (nextType !== "EXPENSE") { setEventId(""); setEventAmount(""); }
    const nextCategory = nextType === "INCOME" ? prefs.incomes[0] : expenseNames[0];
    setCategory(nextCategory);
    setSubcategory((nextType === "INCOME" ? prefs.incomeSubs?.[nextCategory] : prefs.expenses[nextCategory])?.[0] || "");
    if (nextType === "INCOME") setAccountId(transaction?.destinationAccountId || "");
    else {
      const account = selectedAccount && !selectedAccount.archived && (nextType !== "EXPENSE" || selectedAccount.type !== "investment") ? selectedAccount : firstAccount;
      setAccountId(account?.id || "");
      setMode(nextType === "EXPENSE" ? account?.paymentModes.find(item => item.enabled)?.id || "" : "");
    }
    setError("");
  }

  async function save() {
    const result = evaluateAmountExpression(amount);
    const amountMinor = result === null ? NaN : Math.round(result * 100);
    if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) { setError("Enter an amount greater than zero."); return; }
    if (!accountId || !date || (type === "TRANSFER" && (!destination || destination === accountId))) {
      setError("Choose the required accounts and date."); return;
    }
    if (type === "EXPENSE" && selectedAccount?.type === "investment") {
      setError("Investment accounts cannot pay expenses. Transfer funds to a bank or cash account first."); return;
    }
    if (type === "EXPENSE" && !activeModes.some(item => item.id === mode)) {
      setError("Choose an active payment mode for this account."); return;
    }
    if (eventId && eventAmount.trim() && !/^\d+(?:\.\d{1,2})?$/.test(eventAmount.trim())) {
      setError("Enter an event amount greater than zero with up to two decimal places."); return;
    }
    let allocation: { eventId?: string; eventAmount?: number } = {};
    try {
      const normalized = normalizeEventAllocation({ type, amountMinor, eventId: eventId || undefined,
        eventAmount: eventId && eventAmount.trim() ? Math.round(Number(eventAmount) * 100) : undefined });
      allocation = { eventId: normalized.eventId, eventAmount: normalized.eventAmount };
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Choose a valid event amount."); return; }
    const changes = {
      type, amountMinor, note: note.trim(), scope,
      eventId: allocation.eventId, eventAmount: allocation.eventAmount,
      paymentModeId: type === "EXPENSE" ? mode : undefined,
      category: type === "TRANSFER" ? undefined : category,
      subcategory: type === "TRANSFER" ? undefined : subcategory || undefined,
      date: new Date(`${date}T12:00:00`).toISOString(),
      sourceAccountId: type === "INCOME" ? undefined : accountId,
      destinationAccountId: type === "EXPENSE" ? undefined : type === "TRANSFER" ? destination : accountId,
    };
    setSaving(true);
    try {
      if (transaction) {
        await updateTransaction(transaction.id, changes, transaction.version);
        onBack();
      } else {
        await addTransaction(changes);
        onBack();
      }
      setError("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save. Try again."); }
    finally { setSaving(false); }
  }

  async function remove() {
    if (transaction && window.confirm("Delete this transaction? The account balance will be reversed.")) {
      setSaving(true);
      try { await deleteTransaction(transaction.id, transaction.version); onBack(); }
      catch (cause) { setError(cause instanceof Error ? cause.message : "Could not delete."); }
      finally { setSaving(false); }
    }
  }

  const icon = (name: string) => prefs.categoryIcons?.[name] || categoryImages[name] || "/assets/image_8.png";
  const accountName = selectedAccount?.name || "Choose account";
  const accountFields = <div className={"detail-pair detail-account-pair" + (type !== "TRANSFER" ? " detail-payment-panel" : "")}>
    <label>{type === "INCOME" ? "Deposited to" : type === "TRANSFER" ? "From account" : "Paid from"}
      <AppSelect aria-label={type === "INCOME" ? "Deposit account" : "Source account"} value={accountId}
        onChange={event => {
          const nextAccount = accounts.find(account => account.id === event.target.value);
          setAccountId(event.target.value);
          setMode(nextAccount?.paymentModes.find(item => item.enabled)?.id || "");
          setError("");
        }}>
        <option value="">Choose account</option>
        {accounts.filter(account => (!account.archived || account.id === accountId) && (type !== "EXPENSE" || account.type !== "investment" || account.id === accountId))
          .map(account => <option key={account.id} value={account.id}>{account.name}{account.archived ? " (deleted)" : ""}</option>)}
      </AppSelect>
    </label>
    {type === "EXPENSE" && selectedAccount && <fieldset className="transaction-payment-modes">
      <legend>Payment mode</legend>
      {activeModes.length > 0 ? <ToggleButtonGroup exclusive value={mode} aria-label="Payment mode"
        onChange={(_, nextMode: string | null) => { if (nextMode !== null) { setMode(nextMode); setError(""); } }}>
        {activeModes.map(item => <ToggleButton type="button" key={item.id} value={item.id}>{item.name}</ToggleButton>)}
      </ToggleButtonGroup> : <p className="detail-mode-warning">No active payment modes — use Transfer to Cash or another bank.</p>}
      {mode && activeModes.length > 0 && !activeModes.some(item => item.id === mode) &&
        <p className="detail-mode-warning">The previous payment mode is no longer active. Choose an active mode.</p>}
    </fieldset>}
    {type === "TRANSFER" && <label>To account
      <AppSelect aria-label="Destination account" value={destination} onChange={event => setDestination(event.target.value)}>
        <option value="">Choose account</option>
        {accounts.filter(account => account.id !== accountId && (!account.archived || account.id === destination))
          .map(account => <option key={account.id} value={account.id}>{account.name}{account.archived ? " (deleted)" : ""}</option>)}
      </AppSelect>
    </label>}
  </div>;
  return <section className={"transaction-detail-screen "+(transaction?"editing-transaction":"adding-transaction")}>
    <header className="detail-header">
      <div><button type="button" className="detail-back" aria-label="Back" disabled={saving} onClick={onBack}><ArrowLeft size={20} aria-hidden="true" /></button>
      <img src="/assets/meowntracker-icon.svg" alt="" /><h1>{transaction?"Transaction detail":"Add transaction"}</h1></div>
      <span className="detail-space">Space: {scope === "personal" ? "Personal" : "Family"}</span>
    </header>
    <div className="detail-card">
      <div className="detail-left">
        {!transaction&&<div className="transaction-tabs quick-type-tabs">{(["EXPENSE","INCOME","TRANSFER"] as const).map(t=><button type="button" key={t} className={t===type?"active":""} onClick={()=>selectType(t)}>{t.toLowerCase()}</button>)}</div>}
        <div className="detail-summary"><img src={type==="TRANSFER"?"/assets/meowntracker-icon.svg":icon(category)} alt="" width={48} height={48} style={{width:48,height:48,objectFit:"cover",flexShrink:0}} /><div><strong>{note.split("—")[0].trim() || (type==="TRANSFER"?"Transfer":transaction?"Entry":"New transaction")}</strong><small>{type==="TRANSFER"?"Account transfer":category}{type!=="TRANSFER"&&subcategory ? " · " + subcategory : ""}</small><small>{type==="INCOME" ? "Deposited to" : type==="TRANSFER" ? "From" : "Paid from"}: {accountName}{type==="TRANSFER"?" → "+(accounts.find(a=>a.id===destination)?.name||"Choose account"):""}{type==="EXPENSE"&&mode ? " ("+(accounts.find(a=>a.id===accountId)?.paymentModes.find(m=>m.id===mode)?.name||"")+")" : ""}</small></div></div>
        <AmountCalculator value={amount} onChange={setAmount} className="detail-calc-card" quickAmounts={!transaction} />
        <div className="detail-metadata-pair"><label className="detail-merchant">Note or merchant<input value={note} onChange={e=>setNote(e.target.value)} placeholder="Optional note" /></label>
        <label className="detail-date">Date<input type="date" value={date} onChange={e=>setDate(e.target.value)} /></label></div>
        {type!=="TRANSFER"&&accountFields}
        <label className="detail-space-field">Space<AppSelect aria-label="Transaction space" value={scope} onChange={e=>setScope(e.target.value as "personal"|"family")}><option value="personal">Personal</option><option value="family">Family</option></AppSelect></label>
      </div>
      <div className="detail-right">
        {type==="TRANSFER"&&<section className="detail-transfer"><h2>Transfer between accounts</h2><p>Move money between bank, cash, card, and investment accounts.</p>{accountFields}<small>Source and destination accounts must be different. Transfers do not count as income or expenses.</small></section>}
        <div className="transaction-tabs detail-type-tabs">{(["EXPENSE","INCOME","TRANSFER"] as const).map(t=><button type="button" key={t} className={t===type?"active":""} onClick={()=>selectType(t)}>{t.toLowerCase()}</button>)}</div>
        {type!=="TRANSFER" && <><div className="detail-cat-heading">Main category <span>{category}</span></div>
        <div className="detail-categories">{(type==="INCOME"?prefs.incomes:expenseNames).map(n=><button type="button" key={n} className={n===category?"selected":""} onClick={()=>{setCategory(n);setSubcategory((type==="INCOME"?prefs.incomeSubs?.[n]:prefs.expenses[n])?.[0]||"")}}><img src={icon(n)} alt="" width={32} height={32} style={{width:32,height:32,objectFit:"cover",flexShrink:0}} />{n}</button>)}</div>
        {<><div className="detail-cat-heading detail-subheading">Subcategory</div><div className="detail-chips">{(type==="INCOME"?prefs.incomeSubs?.[category]||[]:prefs.expenses[category]||[]).map(n=><button key={n} className={subcategory===n?"selected":""} onClick={()=>setSubcategory(n)}>{n}</button>)}</div></>}</>}
        {type === "EXPENSE" && <EventAllocation eventId={eventId} amount={eventAmount} previousEventId={transaction?.eventId}
          transactionAmountMinor={Math.round((evaluateAmountExpression(amount) ?? 0) * 100)}
          onEvent={id => { setEventId(id); setEventAmount(""); setError(""); }} onAmount={value => { setEventAmount(value); setError(""); }} />}
        {error&&<p className="detail-form-error" role="alert">{error}</p>}
        <footer>{transaction && <button type="button" className="danger-button" disabled={saving} onClick={() => void remove()}>Delete entry</button>}<div className="form-save-actions"><button type="button" className="cancel-button" disabled={saving} onClick={onBack}>Cancel</button><button type="button" className="primary-button" disabled={saving} onClick={() => void save()}>{saving ? "Saving..." : transaction ? "Save changes" : `Save ${type.toLowerCase()}`}</button></div></footer>
      </div>
    </div>
  </section>;
}



