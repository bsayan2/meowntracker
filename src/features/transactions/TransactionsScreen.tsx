import { startOfMonth } from "date-fns";
import { groupDays, monthEntries } from "../../shared/finance/monthEntries";
import { MonthCalendar, MonthControls } from "./MonthCalendar";
import { useMemo, useRef, useState } from "react";
import { Search, ArrowDownRight, ArrowUpRight, ListFilter, Wallet } from "lucide-react";
import type { Preferences } from "../../shared/models/preferences";
import { rupees } from "../../shared/formatMoney";
import { categoryImages } from "../../shared/models/preferences";
import { useFinance } from "../../shared/finance/FinanceProvider";
import type { Transaction } from "../../shared/models/finance";
import { TransactionDetailScreen } from "./TransactionDetailScreen";
import "./transactions-layout.css";
import { compareTransactions } from "../../shared/finance/transactionOrder";

type Filter = "ALL" | "EXPENSE" | "INCOME";
export function TransactionsScreen({ onAdd, prefs }: { prefs: Preferences; onAdd?: () => void }) {
  const { transactions, accounts } = useFinance();
  const [month, setMonth] = useState(()=>startOfMonth(new Date()));
  const [calendar, setCalendar] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [day, setDay] = useState<Date|null>(null);
  const monthly = useMemo(()=>monthEntries(transactions,month),[transactions,month]);
  const [filter, setFilter] = useState<Filter>("ALL"), [query, setQuery] = useState(""), [category, setCategory] = useState(""), [sub, setSub] = useState("");
  const [selected, setSelected] = useState<Transaction | null>(null);
  const returnScroll = useRef(0);
  function selectTransaction(transaction: Transaction) { returnScroll.current = window.scrollY; setSelected(transaction); window.scrollTo(0, 0); }
  const names = filter === "INCOME" ? prefs.incomes : filter === "EXPENSE" ? Object.keys(prefs.expenses) : [...Object.keys(prefs.expenses), ...prefs.incomes];
  const subs = prefs.expenses[category] || prefs.incomeSubs?.[category] || [];
  const filtered = useMemo(() => monthly.filter(t => (filter === "ALL" || t.type === filter) && (!category || t.category === category) && (!sub || t.subcategory === sub) && [t.note, t.category, t.subcategory, t.type].some(v => (v || "").toLowerCase().includes(query.toLowerCase()))).sort(compareTransactions), [monthly, filter, category, sub, query]);
  if (selected && !onAdd) return <section className="access-detail">
    <button className="primary-button" onClick={()=>setSelected(null)}>Back</button>
    <h2>{selected.note || selected.type}</h2><strong>{rupees(selected.amountMinor)}</strong>
    <p>{new Date(selected.date).toLocaleDateString("en-IN")} · {selected.type}</p>
    <p>{[selected.category,selected.subcategory].filter(Boolean).join(" · ")}</p>
    <p>{[selected.sourceAccountId,selected.destinationAccountId].map(id=>accounts.find(a=>a.id===id)?.name).filter(Boolean).join(" → ")}</p>
  </section>;
  if (selected) return <TransactionDetailScreen prefs={prefs} transaction={selected} accounts={accounts} onBack={() => { setSelected(null); requestAnimationFrame(() => window.scrollTo(0, returnScroll.current)); }} />;
  const sum = (type: string) => filtered.filter(t => t.type === type).reduce((n, t) => n + t.amountMinor, 0);
  const grouped = groupDays(filtered);
  const days = Object.entries(grouped);
  const activeFilters = Boolean(query || category || filter !== "ALL");
  return <section className={"transactions-screen ledger-page ledger-design" + (calendar && !showFilters ? " calendar-compact" : "")}>
    <MonthControls month={month} change={setMonth} calendar={calendar} toggle={setCalendar}/>
    {calendar && <button className="calendar-filter-toggle" aria-expanded={showFilters} onClick={()=>setShowFilters(!showFilters)}>
      <ListFilter size={16}/>{showFilters?"Hide filters":activeFilters?"Filters applied":"Search & filters"}
    </button>}
    <div className="ledger-top"><p>Search and review your ledger.</p><div className="ledger-tools"><label className="ledger-search-box"><Search size={18} /><input value={query} onChange={e => setQuery(e.target.value)} aria-label="Search transactions" placeholder="Search merchant or note..." /></label><div className="ledger-type-tabs">{([["ALL", "All"], ["EXPENSE", "Expenses"], ["INCOME", "Income"]] as const).map(([value, label]) => <button key={value} aria-pressed={filter === value} onClick={() => { setFilter(value); setCategory(""); setSub(""); }}>{label}</button>)}</div></div></div>
    <div className={calendar ? "ledger-summary monthly-totals" : "ledger-summary"}><article><ArrowDownRight size={22}/><span>Filtered expenses</span><strong>{rupees(sum("EXPENSE"))}</strong></article><article><ArrowUpRight size={22}/><span>Filtered income</span><strong>{rupees(sum("INCOME"))}</strong></article><article>{calendar ? <><Wallet size={22}/><span>Net flow</span><strong>{rupees(sum("INCOME")-sum("EXPENSE"))}</strong></> : <><ListFilter size={22}/><span>Matching entries</span><strong>{filtered.length}</strong></>}</article></div>
    <div className="ledger-filter-card"><div className="ledger-pills">{["", ...new Set(names)].map(n => <button key={n} aria-pressed={category === n} onClick={() => { setCategory(n); setSub(""); }}>{n || "All categories"}</button>)}</div>{category && <div className="ledger-pills subcategory-pills">{["", ...subs].map(n => <button key={n} aria-pressed={sub === n} onClick={() => setSub(n)}>{n || "All " + category}</button>)}</div>}</div>
    {calendar ? <MonthCalendar month={month} days={grouped} day={day} setDay={setDay} select={selectTransaction}/> : <>
    <div className="ledger-mobile-summary"><span>{filtered.length} transactions</span><strong>Spent: {rupees(sum("EXPENSE"))}</strong></div>
    <div className="ledger-mobile-list">{!filtered.length&&<p className="ledger-empty">No matching transactions. Try another category or search.</p>}{days.map(([day, entries]) => <section key={day}><header><strong>{new Date(day + "T12:00:00").toLocaleDateString("en-IN", { weekday: "long", month: "short", day: "numeric" })}</strong><span>{rupees(entries.filter(t => t.type === "EXPENSE").reduce((n, t) => n + t.amountMinor, 0))}</span></header>{entries.map(t => <button key={t.id} onClick={() => selectTransaction(t)}><img src={prefs.categoryIcons?.[t.category || ""] || categoryImages[t.category || ""] || "/assets/image_8.png"} alt=""/><span><strong>{t.note || t.category || t.type}</strong><small>{[t.category, t.subcategory, t.scope].filter(Boolean).join(" · ")}</small></span><b className={t.type === "INCOME" ? "positive" : "negative"}>{t.type === "INCOME" ? "+" : t.type === "EXPENSE" ? "−" : ""}{rupees(t.amountMinor)}</b></button>)}</section>)}</div>
    <div className="ledger-table"><div className="ledger-table-head"><span>Merchant / Note</span><span>Category · Subcategory</span><span>Date</span><span>Amount</span></div>{!filtered.length && <p className="ledger-empty">No matching transactions.</p>}{filtered.map(t => <button className="ledger-entry" key={t.id} onClick={() => selectTransaction(t)}><span className="ledger-merchant"><img src={prefs.categoryIcons?.[t.category || ""] || categoryImages[t.category || ""] || "/assets/image_8.png"} alt=""/><span><strong>{t.note || t.category || t.type}</strong><small>{t.scope || "Personal"} Space</small></span></span><span className="ledger-category">{t.category || t.type}<small>{t.subcategory}</small></span><span className="ledger-date">{new Date(t.date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span><b className={t.type === "INCOME" ? "positive" : t.type === "EXPENSE" ? "negative" : ""}>{t.type === "INCOME" ? "+" : t.type === "EXPENSE" ? "−" : ""}{rupees(t.amountMinor)}</b></button>)}</div>
    </>}
    {onAdd && <button className="ledger-add" onClick={onAdd}>+ Add transaction</button>}
  </section>;
}
