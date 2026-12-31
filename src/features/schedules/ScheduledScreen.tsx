import { NumericInput } from "../../shared/ui/NumericInput";
import Switch from "@mui/material/Switch";
import { AppSelect } from "../../shared/ui/AppSelect";
import { useRef, useState, type FormEvent } from "react";
import { ArrowLeft, CalendarDays, CircleDollarSign, Plus, Repeat2, Trash2 } from "lucide-react";
import { useFinance } from "../../shared/finance/FinanceProvider";
import { rupees } from "../../shared/formatMoney";
import type { Preferences } from "../../shared/models/preferences";
import type { Schedule } from "../../shared/models/schedule";
import { useScheduleController } from "./useScheduleController";
import { localToday } from "./recurrence";
import { orderSchedules } from "./scheduleOrder";
import "./scheduled.css";

type Draft = Omit<Schedule, "id" | "lastProcessedDate">;
type Period = "all" | Schedule["frequency"];
const dateLabel = (date: string) => date ? new Date(`${date}T12:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "—";

export function ScheduledScreen({ uid, items, prefs, onSync }: { uid: string; items: Schedule[]; prefs: Preferences; onSync: () => Promise<void> }) {
  const { accounts } = useFinance();
  const { error, create, update, setActive, remove } = useScheduleController(uid, onSync);
  const [period, setPeriod] = useState<Period>("all");
  const [editing, setEditing] = useState<Schedule | "new" | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const returnScroll = useRef(0);
  function closeEditor() { setEditing(null); setDraft(null); requestAnimationFrame(() => window.scrollTo(0, returnScroll.current)); }
  const activeAccounts = accounts.filter(account => !account.archived);
  const accountName = (id?: string) => accounts.find(account => account.id === id)?.name ?? "Choose account";
  const monthly = (item: Schedule) => item.amountMinor * (item.frequency === "daily" ? 365 / 12 : item.frequency === "yearly" ? 1 / 12 : 1);
  const active = items.filter(item => item.active);
  const investments = active.filter(item => item.type === "TRANSFER" && accounts.find(account => account.id === item.destinationAccountId)?.type === "investment");
  const expenses = active.filter(item => item.type === "EXPENSE");
  const visible = orderSchedules(items.filter(item => period === "all" || item.frequency === period));

  function openEditor(item?: Schedule) {
    returnScroll.current = window.scrollY;
    window.scrollTo(0, 0);
    const today = localToday();
    setDraft(item ? { name: item.name, type: item.type, amountMinor: item.amountMinor, sourceAccountId: item.sourceAccountId, destinationAccountId: item.destinationAccountId, category: item.category, subcategory: item.subcategory, paymentModeId: item.paymentModeId, scope: item.scope, frequency: item.frequency, startDate: item.startDate, nextDueDate: item.nextDueDate, active: item.active, timeZone: item.timeZone } : { name: "", type: "TRANSFER", amountMinor: 0, sourceAccountId: "", destinationAccountId: "", category: Object.keys(prefs.expenses)[0] ?? "Other", subcategory: "", paymentModeId: "", scope: prefs.defaultSpace, frequency: "monthly", startDate: today, nextDueDate: today, active: true, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Kolkata" });
    setEditing(item ?? "new");
  }
  function change<K extends keyof Draft>(key: K, value: Draft[K]) { setDraft(current => current ? { ...current, [key]: value } : current); }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!draft) return;
    const input: Draft = { ...draft, nextDueDate: draft.startDate };
    if (input.type === "TRANSFER") { delete input.category; delete input.subcategory; delete input.paymentModeId; }
    else delete input.destinationAccountId;
    for (const key of Object.keys(input) as (keyof Draft)[]) if (input[key] === undefined) delete input[key];
    const saved = editing === "new" ? await create(input) : editing ? await update(editing.id, input) : false;
    if (saved) closeEditor();
  }

  if (draft && editing) return <section className="schedule-editor">
    <header className="schedule-task-header"><button type="button" className="schedule-back" aria-label="Back" onClick={closeEditor}><ArrowLeft size={20} aria-hidden="true" /></button><img src="/assets/meowntracker-icon.svg" alt="" width={36} height={36}/><h1>{editing === "new" ? "New schedule" : "Edit schedule"}</h1></header>
    <div className="schedule-editor-heading"><span><CalendarDays /></span><div><h2>{editing === "new" ? "Create a schedule" : "Edit schedule"}</h2><p>Set up a recurring ledger entry for a transfer or expense.</p></div></div>
    {error && <p className="error" role="alert">{error}</p>}
    <form onSubmit={event => void save(event)}><div className="schedule-form-grid">
      <div className="schedule-form-card"><h3>Schedule details</h3><p>What should be recorded?</p>
        <label>TRANSACTION TYPE</label><div className="schedule-type-picker"><button type="button" className={draft.type === "TRANSFER" ? "selected" : ""} onClick={() => change("type", "TRANSFER")}><Repeat2 size={18} /> Transfer</button><button type="button" className={draft.type === "EXPENSE" ? "selected" : ""} onClick={() => change("type", "EXPENSE")}><CircleDollarSign size={18} /> Expense</button></div>
        <label htmlFor="schedule-amount">AMOUNT</label><div className="schedule-amount"><span>₹</span><NumericInput id="schedule-amount" required min="0.01" step="0.01" value={draft.amountMinor ? draft.amountMinor / 100 : ""} onChange={event => change("amountMinor", Math.round(Number(event.target.value) * 100))} placeholder="0.00" /></div>
        <label htmlFor="schedule-name">SCHEDULE NAME</label><input id="schedule-name" required value={draft.name} onChange={event => change("name", event.target.value)} placeholder="e.g. Monthly investment" />
        <label htmlFor="schedule-scope">SPACE</label><AppSelect aria-label="Schedule space" id="schedule-scope" value={draft.scope} onChange={event => change("scope", event.target.value as Schedule["scope"])}><option value="personal">Personal</option><option value="family">Family</option></AppSelect>
        <label className="schedule-switch-line"><span><strong>Auto record</strong><small>Record due entries when you open the app or press Sync.</small></span><Switch checked={draft.active} onChange={(_, checked) => change("active", checked)} slotProps={{input:{"aria-label":"Auto record schedule"}}}/></label>
      </div>
      <div className="schedule-form-card"><h3>Accounts & timing</h3><p>Where and when should it happen?</p>
        <label htmlFor="schedule-source">FROM ACCOUNT</label><AppSelect aria-label="From account" id="schedule-source" required value={draft.sourceAccountId} onChange={event => { change("sourceAccountId", event.target.value); change("paymentModeId", ""); }}><option value="">Choose account</option>{activeAccounts.filter(account => draft.type === "TRANSFER" || account.type !== "investment").map(account => <option key={account.id} value={account.id}>{account.name}</option>)}</AppSelect>
        {draft.type === "TRANSFER" ? <><label htmlFor="schedule-destination">TO ACCOUNT</label><AppSelect aria-label="To account" id="schedule-destination" required value={draft.destinationAccountId ?? ""} onChange={event => change("destinationAccountId", event.target.value)}><option value="">Choose account</option>{activeAccounts.filter(account => account.id !== draft.sourceAccountId).map(account => <option key={account.id} value={account.id}>{account.name}</option>)}</AppSelect></> : <><label htmlFor="schedule-category">CATEGORY</label><AppSelect aria-label="Expense category" id="schedule-category" required value={draft.category ?? ""} onChange={event => { change("category", event.target.value); change("subcategory", ""); }}>{Object.keys(prefs.expenses).map(value => <option key={value}>{value}</option>)}</AppSelect><label htmlFor="schedule-subcategory">SUBCATEGORY</label><AppSelect aria-label="Schedule subcategory" id="schedule-subcategory" value={draft.subcategory ?? ""} onChange={event => change("subcategory", event.target.value)}><option value="">Choose subcategory</option>{[...new Set([...(prefs.expenses[draft.category ?? ""] ?? []), ...(draft.subcategory ? [draft.subcategory] : [])])].map(value => <option key={value} value={value}>{value}</option>)}</AppSelect><label htmlFor="schedule-mode">PAYMENT MODE</label><AppSelect aria-label="Schedule payment mode" id="schedule-mode" value={draft.paymentModeId ?? ""} onChange={event => change("paymentModeId", event.target.value)}><option value="">Choose mode</option>{accounts.find(account => account.id === draft.sourceAccountId)?.paymentModes.filter(mode => mode.enabled).map(mode => <option key={mode.id} value={mode.id}>{mode.name}</option>)}</AppSelect></>}
        <label htmlFor="schedule-frequency">REPEAT</label><AppSelect aria-label="Repeat period" id="schedule-frequency" value={draft.frequency} onChange={event => change("frequency", event.target.value as Schedule["frequency"])}><option value="daily">Daily</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option></AppSelect>
        <label htmlFor="schedule-date">FIRST DUE DATE</label><input id="schedule-date" required type="date" value={draft.startDate} onChange={event => change("startDate", event.target.value)} />
        <div className="schedule-preview"><strong>Schedule summary</strong><span>{draft.name || "This schedule"} will record {draft.amountMinor ? rupees(draft.amountMinor) : "an amount"} {draft.frequency} from {accountName(draft.sourceAccountId)}{draft.type === "TRANSFER" ? ` to ${accountName(draft.destinationAccountId)}` : " as an expense"}, starting {dateLabel(draft.startDate)}.</span></div>
      </div>
    </div><div className="schedule-form-actions"><button type="button" onClick={closeEditor}>Cancel</button><button type="submit" className="primary-button">{editing === "new" ? "Create schedule" : "Save changes"}</button></div></form>
  </section>;

  return <section className="scheduled-screen">
    <div className="schedule-title-row"><div><span className="schedule-kicker">AUTOMATION / SCHEDULED</span><h2>Scheduled payments</h2><p>Recurring transfers and expenses are recorded when you open the app or press Sync.</p></div><button className="primary-button" onClick={() => openEditor()}><Plus size={18} /> New schedule</button></div>
    {error && <p className="error" role="alert">{error}</p>}
    <div className="schedule-summary-grid"><article className="schedule-summary-card total"><span>MONTHLY AUTO-DEDUCT</span><strong>{rupees(Math.round(active.reduce((sum, item) => sum + monthly(item), 0)))}</strong><small>Estimated monthly equivalent · {active.length} active rules</small></article><article className="schedule-summary-card invest"><span>TO INVESTMENTS</span><strong>{rupees(Math.round(investments.reduce((sum, item) => sum + monthly(item), 0)))}</strong><small>{investments.length} active transfer rules</small></article><article className="schedule-summary-card expense"><span>SCHEDULED EXPENSES</span><strong>{rupees(Math.round(expenses.reduce((sum, item) => sum + monthly(item), 0)))}</strong><small>{expenses.length} active expense rules</small></article></div>
    <div className="schedule-list-heading"><div><h3>Your schedules</h3><p>Manage when recurring entries are recorded.</p></div><div className="schedule-filters" aria-label="Filter schedules">{(["all", "daily", "monthly", "yearly"] as Period[]).map(value => <button key={value} className={period === value ? "selected" : ""} onClick={() => setPeriod(value)}>{value[0].toUpperCase() + value.slice(1)}</button>)}</div></div>
    <div className="schedule-list">{!visible.length && <div className="schedule-empty">No {period === "all" ? "scheduled transactions" : `${period} schedules`} yet. Create one to get started.</div>}{visible.map(item => <article className="schedule-item" key={item.id}><button type="button" className="schedule-card-edit" aria-label={`Edit ${item.name}`} onClick={() => openEditor(item)} /><span className={`schedule-item-icon ${item.type.toLowerCase()}`}>{item.type === "TRANSFER" ? <Repeat2 size={22} /> : <CircleDollarSign size={22} />}</span><div className="schedule-item-main"><div><strong>{item.name}</strong><span className={`schedule-type-badge ${item.type.toLowerCase()}`}>{item.type}</span></div><small>{accountName(item.sourceAccountId)} {item.type === "TRANSFER" ? `→ ${accountName(item.destinationAccountId)}` : `· ${item.category ?? "Expense"}`}</small><small>{item.frequency} · Next {dateLabel(item.nextDueDate)}{item.lastProcessedDate ? ` · Last recorded ${dateLabel(item.lastProcessedDate)}` : ""}</small></div><div className="schedule-item-side"><strong>{rupees(item.amountMinor)}</strong><small>{item.frequency}</small></div><Switch checked={item.active} onChange={(_, checked) => void setActive(item.id, checked)} slotProps={{input:{"aria-label":(item.active?"Pause ":"Resume ")+item.name}}}/><div className="schedule-item-actions"><button onClick={() => void remove(item.id)} aria-label={`Delete ${item.name}`}><Trash2 size={16} /></button></div></article>)}</div>
    <div className="schedule-bottom-grid"><div><strong>Built for your ledger</strong><p>Transfers move value between accounts. Expenses debit the selected account. Each due date is recorded once across your devices.</p></div><div><strong>Next auto-record</strong><p>{active.length ? `Next due ${dateLabel([...active].sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))[0].nextDueDate)}. Open the app or use Sync to process it.` : "Activate a schedule to see its next due date."}</p></div></div>
  </section>;
}
