import { useState } from "react";
import { useFinance } from "../../shared/finance/FinanceProvider";
import { rupees } from "../../shared/formatMoney";
import { type Preferences } from "../../shared/models/preferences";
import type { Schedule } from "../../shared/models/schedule";
import { useScheduleController } from "./useScheduleController";

export function ScheduledScreen({ uid, items, prefs, onSync }: { uid: string; items: Schedule[]; prefs: Preferences; onSync: () => Promise<void> }) {
  const { accounts } = useFinance();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [startDate, setStartDate] = useState("");
  const [type, setType] = useState<"EXPENSE" | "TRANSFER">("TRANSFER");
  const [frequency, setFrequency] = useState<Schedule["frequency"]>("monthly");
  const [source, setSource] = useState("");
  const [destination, setDestination] = useState("");
  const [category, setCategory] = useState("Housing & Bills");
  const [subcategory, setSubcategory] = useState("");
  const [paymentMode, setPaymentMode] = useState("");
  const [scope, setScope] = useState<Schedule["scope"]>(prefs.defaultSpace);
  const { error, create, setActive, remove } = useScheduleController(uid, onSync);
  const activeAccounts = accounts.filter(account => !account.archived);
  const sourceAccounts = activeAccounts.filter(account => type === "TRANSFER" || account.type !== "investment");

  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (await create({
        name, amountMinor: Math.round(Number(amount) * 100), type, frequency, startDate,
        nextDueDate: startDate, sourceAccountId: source, active: true, scope,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata",
        ...(type === "TRANSFER" ? { destinationAccountId: destination } : { category, subcategory: subcategory.trim(), paymentModeId: paymentMode }),
      })) {
      setName(""); setAmount(""); setStartDate(""); setSource(""); setDestination(""); setOpen(false);
    }
  }

  return <section className="scheduled-screen">
    <div className="section-heading"><div><h2>Scheduled transactions</h2><p className="muted">Due transfers and expenses are recorded when you open the app or press Sync now.</p></div><button className="primary-button" onClick={() => setOpen(!open)}>+ Add schedule</button></div>
    {error && <p className="error" role="alert">{error}</p>}
    {open && <form className="account-form" onSubmit={event => void add(event)}><h3>Add recurring transaction</h3>
      <label>Name<input required value={name} onChange={event => setName(event.target.value)} /></label>
      <label>Type<select value={type} onChange={event => { setType(event.target.value as typeof type); setSource(""); setDestination(""); }}><option value="TRANSFER">Transfer / Invest</option><option value="EXPENSE">Expense</option></select></label>
      <label>Amount (INR)<input required type="number" min="0.01" step="0.01" value={amount} onChange={event => setAmount(event.target.value)} /></label>
      <label>First due date<input required type="date" value={startDate} onChange={event => setStartDate(event.target.value)} /></label>
      <label>Repeat<select value={frequency} onChange={event => setFrequency(event.target.value as Schedule["frequency"])}><option value="daily">Daily</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option></select></label>
      <label>From account<select required value={source} onChange={event => { setSource(event.target.value); setPaymentMode(""); }}><option value="">Choose account</option>{sourceAccounts.map(account => <option key={account.id} value={account.id}>{account.name}</option>)}</select></label>
      {type === "TRANSFER" ? <label>To account<select required value={destination} onChange={event => setDestination(event.target.value)}><option value="">Choose account</option>{activeAccounts.filter(account => account.id !== source).map(account => <option key={account.id} value={account.id}>{account.name}</option>)}</select></label> : <><label>Payment mode<select value={paymentMode} onChange={event => setPaymentMode(event.target.value)}><option value="">Choose mode</option>{accounts.find(account => account.id === source)?.paymentModes.filter(mode => mode.enabled).map(mode => <option key={mode.id} value={mode.id}>{mode.name}</option>)}</select></label><label>Category<select value={category} onChange={event => setCategory(event.target.value)}>{Object.keys(prefs.expenses).map(value => <option key={value}>{value}</option>)}</select></label><label>Subcategory<input value={subcategory} onChange={event => setSubcategory(event.target.value)} /></label></>}
      <label>Space<select value={scope} onChange={event => setScope(event.target.value as Schedule["scope"])}><option value="personal">Personal</option><option value="family">Family</option></select></label>
      <button className="primary-button">Save schedule</button><button type="button" onClick={() => setOpen(false)}>Cancel</button>
    </form>}
    <div className="dashboard-panel"><h2>Recurring schedule</h2>
      {!items.length && <p className="muted">No scheduled transactions yet.</p>}
      {[...items].sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate)).map(item => <div className="schedule-row" key={item.id}>
        <img src="/assets/image_3.png" width={36} height={36} alt="" />
        <div><strong>{item.name}</strong><small>{[item.type === "TRANSFER" ? "Transfer / Invest" : "Expense", item.frequency, `Next ${item.nextDueDate}`, item.lastProcessedDate ? `Last processed ${item.lastProcessedDate}` : "", item.active ? "" : "Paused"].filter(Boolean).join(" · ")}</small><small>{accounts.find(account => account.id === item.sourceAccountId)?.name} {item.type === "TRANSFER" ? `→ ${accounts.find(account => account.id === item.destinationAccountId)?.name ?? "Missing account"}` : `· ${item.category ?? "Expense"}`}</small></div>
        <b>{rupees(item.amountMinor)}</b><button onClick={() => void setActive(item.id, !item.active)}>{item.active ? "Pause" : "Resume"}</button><button onClick={() => void remove(item.id)}>Delete</button>
      </div>)}
    </div>
  </section>;
}
