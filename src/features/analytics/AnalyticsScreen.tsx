import { useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, ArrowRight, SlidersHorizontal, Layers, X, Info, TrendingUp, TrendingDown, Wallet, ReceiptText, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, differenceInCalendarDays, endOfMonth, format } from "date-fns";
import { BarChart, Bar, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import useMediaQuery from "@mui/material/useMediaQuery";
import { AppSelect } from "../../shared/ui/AppSelect";
import { useFinance } from "../../shared/finance/FinanceProvider";
import { useSpendingEvents } from "../../shared/finance/useSpendingEvents";
import type { Transaction } from "../../shared/models/finance";
import { categoryImages, type Preferences } from "../../shared/models/preferences";
import { rupees } from "../../shared/formatMoney";
import { compareTransactions } from "../../shared/finance/transactionOrder";
import type { AnalyticsDestination } from "./analyticsDestination";
import { chartBuckets, cycleRange, dateRange, dayKey, eventAmount, groupSpending, inRange, isAdjustment, previousRange, summarize, type RangePreset } from "./analytics";

type Drill = { label: string; match: (t: Transaction) => boolean };
export function AnalyticsScreen({ prefs, onSelectTransaction, initialDestination, active = true }: { prefs: Preferences; onSelectTransaction: (t: Transaction) => void; initialDestination?: AnalyticsDestination; active?: boolean }) {
  const { transactions, accounts } = useFinance();
  const { events, ready, error } = useSpendingEvents();
  const [now] = useState(() => new Date());
  const [preset, setPreset] = useState<RangePreset>(initialDestination ? "cycle" : "month");
  const [start, setStart] = useState(dayKey(new Date(now.getFullYear(), now.getMonth(), 1)));
  const [end, setEnd] = useState(dayKey(now));
  const [scope, setScope] = useState("all"), [accountId, setAccountId] = useState(""), [eventId, setEventId] = useState("");
  const [category, setCategory] = useState(initialDestination?.category || ""), [subcategory, setSubcategory] = useState("");
  const [period, setPeriod] = useState<"daily" | "weekly" | "monthly">("weekly");
  const [drill, setDrill] = useState<Drill | null>(() => initialDestination?.section === "transactions" ? {
    label: initialDestination.category ? `Category breakdown: ${initialDestination.category}` : "Other categories",
    match: t => t.type === "EXPENSE" && !isAdjustment(t) && !initialDestination.excludedCategories?.includes(t.category || "Other"),
  } : null);
  const [limit, setLimit] = useState(20);
  const [breakdownBy, setBreakdownBy] = useState("category");
  const [expandedBreakdown, setExpandedBreakdown] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(!!initialDestination?.category);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [chartPage, setChartPage] = useState(0);
  const mobile = useMediaQuery("(max-width:760px)");
  useEffect(() => {
    if (!initialDestination) return;
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(`analytics-${initialDestination.section}`);
      if (initialDestination.section === "budget") target?.querySelector("details")?.setAttribute("open", "");
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ behavior: "instant", block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, [initialDestination]);
  const filterCount = [scope !== "all", !!accountId, !!category, !!subcategory].filter(Boolean).length;
  function resetFilters() { setScope("all"); setAccountId(""); setCategory(""); setSubcategory(""); resetDrill(); }
  function changeReport(value: string) { setEventId(value); setPreset(value ? "all" : "month"); setPeriod(value ? "monthly" : "weekly"); setChartPage(0); resetFilters(); }
  const displayDate = (date: Date) => format(date, "d MMM yyyy");
  const range = dateRange(preset, now, prefs.cycleStartDay ?? 1, start, end);
  const valid = !range || (Number.isFinite(range.start.getTime()) && Number.isFinite(range.end.getTime()) && range.start <= range.end);
  const base = transactions.filter(t => (scope === "all" || t.scope === scope) && (!accountId || t.sourceAccountId === accountId || t.destinationAccountId === accountId) && (!eventId || (eventId === "none" ? t.type === "EXPENSE" && !t.eventId : t.type === "EXPENSE" && t.eventId === eventId)) && (!category || t.category === category) && (!subcategory || t.subcategory === subcategory));
  const entries = valid ? base.filter(t => inRange(t, range)) : [];
  const expenses = entries.filter(t => t.type === "EXPENSE" && !isAdjustment(t));
  const allocated = !!eventId && eventId !== "none";
  const amount = (t: Transaction) => allocated ? eventAmount(t) : t.amountMinor;
  const totals = summarize(entries, accounts);
  const spent = expenses.reduce((sum, t) => sum + amount(t), 0);
  const portfolio = accounts.filter(a => !a.archived && a.type === "investment").reduce((sum, a) => sum + a.currentBalanceMinor, 0);
  const accountName = (t: Transaction) => accounts.find(a => a.id === t.sourceAccountId)?.name || "Unknown account";
  const paymentName = (t: Transaction) => {
    const a = accounts.find(a => a.id === t.sourceAccountId);
    return a?.paymentModes.find(m => m.id === t.paymentModeId)?.name || (a?.type === "cash" ? "Cash" : "Other / unavailable");
  };
  const categories = [...new Set(transactions.map(t => t.category).filter((v): v is string => !!v))].sort();
  const subs = [...new Set(transactions.filter(t => !category || t.category === category).map(t => t.subcategory).filter((v): v is string => !!v))].sort();
  const dates = entries.map(t => new Date(t.date)).sort((a, b) => a.getTime() - b.getTime());
  const effectiveRange = range || { start: dates[0] || now, end: dates[dates.length - 1] || now };
  const data = valid ? chartBuckets(entries, effectiveRange, period, accounts, allocated) : [];
  const comparison = valid && range && range.start <= now ? previousRange(range, now) : null;
  const sumExpenses = (items: Transaction[]) => items.filter(t => t.type === "EXPENSE" && !isAdjustment(t)).reduce((sum, t) => sum + amount(t), 0);
  const currentSpend = comparison ? sumExpenses(base.filter(t => inRange(t, comparison.current))) : 0;
  const previousSpend = comparison ? sumExpenses(base.filter(t => inRange(t, comparison.previous))) : 0;
  const delta = currentSpend - previousSpend;
  const categoryChanges = comparison ? groupSpending(base.filter(t => t.type === "EXPENSE" && !isAdjustment(t) && (inRange(t, comparison.current) || inRange(t, comparison.previous))), t => t.category || "Other", t => (inRange(t, comparison.current) ? amount(t) : 0) - (inRange(t, comparison.previous) ? amount(t) : 0)) : [];
  const driver = delta > 0 ? categoryChanges.find(([, value]) => value > 0) : delta < 0 ? [...categoryChanges].reverse().find(([, value]) => value < 0) : undefined;
  const cycle = cycleRange(now, prefs.cycleStartDay ?? 1);
  // Budget is a single ledger-wide setting, independent of report filters.
  const cycleSpent = transactions.filter(t => t.type === "EXPENSE" && !isAdjustment(t) && inRange(t, { start: cycle.start, end: now })).reduce((sum, t) => sum + t.amountMinor, 0);
  const budget = prefs.budget * 100;
  const elapsed = differenceInCalendarDays(now, cycle.start) + 1;
  const daysLeft = Math.max(0, differenceInCalendarDays(cycle.end, now));
  const projected = Math.round(cycleSpent / elapsed * (elapsed + daysLeft));
  const remaining = budget - cycleSpent;
  const matching = entries.filter(t => !drill || drill.match(t)).sort(compareTransactions);
  function resetDrill() { setDrill(null); setLimit(20); }
  function selectDrill(label: string, match: Drill["match"]) { setDrill({ label, match }); setLimit(20); document.getElementById("analytics-transactions")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" }); }
  const chartPages = Math.max(1, Math.ceil(data.length / 5));
  const activeChartPage = Math.min(chartPage, chartPages - 1);
  const visibleData = mobile ? data.slice(activeChartPage * 5, activeChartPage * 5 + 5) : data;
  const iconFor = (name: string) => prefs.categoryIcons?.[name] || categoryImages[name] || "/assets/image_8.png";
  const event = events.find(e => e.id === eventId);
  const reportTitle = event ? `${event.icon} ${event.name}`.trim() : eventId === "none" ? "Expenses without an event" : "Analytics";
  const rangeLabel = valid && range ? `${displayDate(range.start)} – ${displayDate(range.end)}` : preset === "all" ? "Full history" : "Choose a valid date range";
  const breakdownKey = breakdownBy === "category" ? (t: Transaction) => t.category || "Other" : breakdownBy === "subcategory" ? (t: Transaction) => t.subcategory || "Unspecified" : breakdownBy === "account" ? accountName : paymentName;
  const breakdownRows = groupSpending(expenses, breakdownKey, amount);
  function selectBucket(key: string, metric?: string) {
    const from = new Date(`${key}T00:00:00`);
    const to = period === "monthly" ? endOfMonth(from) : addDays(from, period === "weekly" ? 6 : 0);
    const label = data.find(d => d.key === key)?.label || key;
    selectDrill(`${label}${metric ? ` · ${metric === "invested" ? "Net investments" : metric === "income" ? "Income" : "Expenses"}` : ""}`, t => inRange(t, { start: from, end: to }) && !isAdjustment(t) && (!metric || (metric === "income" ? t.type === "INCOME" : metric === "expense" ? t.type === "EXPENSE" : !!(summarize([t], accounts).contributions || summarize([t], accounts).withdrawals))));
  }
  return <section className={`analytics-screen analytics-design analytics-updated ${allocated ? "analytics-event-report" : ""}`} aria-label={allocated ? "Event analytics" : "Analytics overview"}>
    <header className="analytics-report-heading">
      <div><h2>{reportTitle}{event && <span className={`analytics-event-status ${event.status}`}>{event.status}</span>}</h2>
        <p>{allocated ? "Event spending report" : "Your cashflow, spending breakdown, and underlying transactions"}<span className="analytics-heading-range"> · {rangeLabel}</span></p>
      </div>
      <button className="analytics-about-button" onClick={() => setAboutOpen(true)}><Info size={16} aria-hidden="true" /><span>{mobile ? "About" : "About these numbers"}</span></button>
    </header>

    <div className="analytics-toolbar">
      <div className="analytics-primary-filters">
        <label>View<AppSelect aria-label="Event summary" value={eventId} disabled={!ready} onChange={e => changeReport(e.target.value)}>
          <option value="">All activity</option><option value="none">Expenses without an event</option>
          {events.map(e => <option key={e.id} value={e.id}>{e.icon} {e.name} ({e.status})</option>)}
        </AppSelect></label>
        <label>Date range<AppSelect aria-label="Date range" value={preset} onChange={e => { setPreset(e.target.value as RangePreset); setPeriod(["year", "all"].includes(e.target.value) ? "monthly" : "weekly"); setChartPage(0); resetDrill(); }}>
          {([["month", "This month"], ["previous", "Previous month"], ["cycle", "Current budget cycle"], ["year", "This year"], ["all", "Full history"], ["custom", "Custom range"]] as const).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </AppSelect></label>
        <div className="analytics-filter-actions"><button className="analytics-filter-toggle" aria-expanded={filtersOpen} aria-controls="analytics-more-filters" onClick={() => setFiltersOpen(!filtersOpen)}><SlidersHorizontal size={16} aria-hidden="true" />Filters{filterCount > 0 && <span>{filterCount}</span>}</button><button className="analytics-reset" disabled={!filterCount} onClick={resetFilters}>Clear filters</button></div>
      </div>
      {preset === "custom" && <div className="analytics-custom-dates">
        <label>From<input aria-label="Start date" type="date" value={start} onChange={e => { setStart(e.target.value); setChartPage(0); resetDrill(); }} /></label>
        <label>To<input aria-label="End date" type="date" value={end} onChange={e => { setEnd(e.target.value); setChartPage(0); resetDrill(); }} /></label>
      </div>}
      <div id="analytics-more-filters" hidden={!filtersOpen}><div className="analytics-filter-grid">
        <label>Account<AppSelect aria-label="Analytics account" value={accountId} onChange={e => { setAccountId(e.target.value); resetDrill(); }}><option value="">All accounts</option>{accounts.map(a => <option key={a.id} value={a.id}>{a.name}{a.archived ? " (archived)" : ""}</option>)}</AppSelect></label>
        <label>Tag<AppSelect aria-label="Analytics tag" value={scope} onChange={e => { setScope(e.target.value); resetDrill(); }}>{["all", "personal", "family"].map(s => <option key={s} value={s}>{s === "all" ? "All tags" : s === "personal" ? "Personal" : "Family"}</option>)}</AppSelect></label>
        <label>Category<AppSelect aria-label="Analytics category" value={category} onChange={e => { setCategory(e.target.value); setSubcategory(""); resetDrill(); }}><option value="">All categories</option>{categories.map(c => <option key={c} value={c}>{c}</option>)}</AppSelect></label>
        <label>Subcategory<AppSelect aria-label="Analytics subcategory" value={subcategory} onChange={e => { setSubcategory(e.target.value); resetDrill(); }}><option value="">All subcategories</option>{subs.map(c => <option key={c} value={c}>{c}</option>)}</AppSelect></label>
      </div></div>
      {filterCount > 0 && <div className="analytics-active-filters" aria-label="Active filters">
        {scope !== "all" && <button onClick={() => { setScope("all"); resetDrill(); }}>{scope}<X size={13} aria-label="Remove tag filter" /></button>}
        {accountId && <button onClick={() => { setAccountId(""); resetDrill(); }}>{accounts.find(a => a.id === accountId)?.name || "Account"}<X size={13} aria-label="Remove account filter" /></button>}
        {category && <button onClick={() => { setCategory(""); setSubcategory(""); resetDrill(); }}>{category}<X size={13} aria-label="Remove category filter" /></button>}
        {subcategory && <button onClick={() => { setSubcategory(""); resetDrill(); }}>{subcategory}<X size={13} aria-label="Remove subcategory filter" /></button>}
      </div>}
    </div>
    {error && <p role="alert" className="error">{error}</p>}{!ready && !error && <p role="status">Loading events…</p>}
    {!valid && <p role="alert" className="error">Choose valid dates with the start on or before the end.</p>}

    <div className={`analytics-kpis ${allocated ? "analytics-event-kpis" : ""}`}>
      {allocated ? <>
        <article className="analytics-expense"><span>{mobile ? "Allocated spending" : "Total allocated event spending"}<Layers size={20} aria-hidden="true" /></span><strong>{rupees(spent)}</strong><small>Only the amount assigned to this event.</small></article>
        <article className="analytics-linked"><span>Linked expenses<ReceiptText size={20} aria-hidden="true" /></span><strong>{expenses.length}<em> {expenses.length === 1 ? "expense" : "expenses"}</em></strong><small>{rangeLabel}</small></article>
      </> : <>
        <article className="analytics-income"><span>Income<ArrowDownLeft size={20} aria-hidden="true" /></span><strong>{rupees(totals.income)}</strong><small>Excludes balance adjustments</small></article>
        <article className="analytics-expense"><span>Expenses<ArrowUpRight size={20} aria-hidden="true" /></span><strong>{rupees(spent)}</strong><small>{totals.income ? `${(spent / totals.income * 100).toFixed(1)}% of income` : "No income in selection"}</small></article>
        <article className="analytics-net"><span>Net cashflow<Wallet size={20} aria-hidden="true" /></span><strong className={totals.income - spent >= 0 ? "positive" : "negative"}>{totals.income - spent > 0 ? "+" : ""}{rupees(totals.income - spent)}</strong><small>Before investing</small></article>
        <article className="analytics-investments"><span>Net investments<TrendingUp size={20} aria-hidden="true" /></span><strong>{rupees(totals.contributions - totals.withdrawals)}</strong><small>Added {rupees(totals.contributions)} · Withdrawn {rupees(totals.withdrawals)}</small><small>Current value: {rupees(portfolio)}<span className="analytics-visually-hidden"> across all active investment accounts, independent of report filters</span></small></article>
      </>}
    </div>

    {(comparison || !eventId) && <div className="analytics-secondary-cards">
      {comparison && <article className="analytics-insight" aria-label="Spending comparison">
        <span className={`analytics-comparison-icon ${delta > 0 ? "increased" : ""}`}>{delta > 0 ? <TrendingUp size={20} aria-hidden="true" /> : <TrendingDown size={20} aria-hidden="true" />}</span>
        <div><strong>{delta === 0 ? "Spending is unchanged" : `Spending ${delta > 0 ? "up" : "down"} ${rupees(Math.abs(delta))}`}{previousSpend > 0 && delta !== 0 ? ` (${Math.abs(delta / previousSpend * 100).toFixed(1)}%)` : ""}</strong>
          {driver && <p>Biggest change: {driver[0]} ({driver[1] > 0 ? "+" : "−"}{rupees(Math.abs(driver[1]))})</p>}
          <details><summary>Comparison dates</summary><p>{displayDate(comparison.current.start)} – {displayDate(comparison.current.end)} vs {displayDate(comparison.previous.start)} – {displayDate(comparison.previous.end)}.{previousSpend === 0 ? " No spending recorded in the previous period." : ""}</p></details>
        </div>
      </article>}
      {!eventId && <article className="analytics-budget" id="analytics-budget" tabIndex={-1} aria-label="Budget analysis">
        <details><summary><span><strong>{budget > 0 ? remaining >= 0 ? `${rupees(remaining)} remaining` : `${rupees(-remaining)} over budget` : "Set a monthly spending target"}</strong><small>Current ledger-wide budget · Independent of filters</small>{budget > 0 && <small>Spent {rupees(cycleSpent)} of {rupees(budget)} ({Math.round(cycleSpent / budget * 100)}%)</small>}</span><ChevronDown size={20} aria-hidden="true" /></summary>
          <div className="analytics-budget-details"><div><small>Daily allowance</small><strong>{rupees(Math.max(0, remaining) / (daysLeft + 1))} / day</strong><small>{daysLeft} days after today</small></div><div><small>Projected spending</small><strong>{rupees(projected)}</strong></div><div><small>Budget cycle</small><strong>{format(cycle.start, "d MMM")} – {format(cycle.end, "d MMM")}</strong></div></div>
          {!budget && <p>Set your target in Settings to track pacing.</p>}
        </details>
        {budget > 0 && <progress aria-label="Current budget usage" max={budget} value={Math.min(cycleSpent, budget)} />}
      </article>}
    </div>}

    <div className="analytics-columns">
      <article className="analytics-chart-card">
        <div className="analytics-card-heading"><div><h2>{allocated ? mobile ? "Allocated over time" : "Allocated Event Spending Over Time" : mobile ? "Cashflow over time" : "Cashflow & Investments Over Time"}</h2><p className="analytics-helper">Select a bar to inspect {allocated ? "its linked expenses" : "matching transactions"}.</p></div>
          <div className="segmented-control" role="group" aria-label="Chart grouping">{(["daily", "weekly", "monthly"] as const).map(p => <button key={p} aria-pressed={period === p} onClick={() => { setPeriod(p); setChartPage(0); }}>{p === "daily" ? "Day" : p === "weekly" ? "Week" : "Month"}</button>)}</div>
        </div>
        <div className="analytics-chart-legend">{!allocated && <span className="analytics-legend-income">Income</span>}<span className="analytics-legend-expense">{allocated ? "Allocated spending" : "Expenses"}</span>{!allocated && <span className="analytics-legend-invested">Net investments</span>}</div>
        {entries.length ? <div className="analytics-chart-scroll"><div style={{ width: "100%", minWidth: mobile ? 0 : Math.max(280, data.length * 42), height: mobile ? 180 : 260 }}>
          {active && <ResponsiveContainer width="100%" height="100%"><BarChart data={visibleData} margin={{ top: 12, right: 6, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#e2e2de" strokeDasharray="3 3" /><XAxis dataKey="label" tick={{ fontSize: mobile ? 9 : 11 }} tickLine={false} axisLine={{ stroke: "#e2e2de" }} tickFormatter={label => String(label).replace(/ \d{2}$/, "")} interval="preserveStartEnd" />
            <YAxis width={mobile ? 42 : 55} tick={{ fontSize: mobile ? 9 : 11 }} axisLine={false} tickLine={false} tickFormatter={v => `₹${Number(v).toLocaleString("en-IN", { notation: "compact" })}`} />
            <Tooltip formatter={v => rupees(Math.round(Number(v) * 100))} cursor={{ fill: "#efefed" }} />
            {([...(allocated ? [] : ["income"]), "expense", ...(allocated ? [] : ["invested"])] as const).map(key => <Bar key={key} dataKey={key} name={key === "income" ? "Income" : key === "expense" ? "Expenses" : "Net investments"} fill={key === "income" ? "#15803d" : key === "expense" ? "#c81e1e" : "#fde047"} stroke={key === "invested" ? "#a18b26" : undefined} radius={[4, 4, 0, 0]} maxBarSize={mobile ? 14 : 24} isAnimationActive={false} onClick={(_bar, index) => { const bucket = visibleData[index]; if (bucket) selectBucket(bucket.key, key); }} />)}
          </BarChart></ResponsiveContainer>}
        </div></div> : <div className="analytics-empty"><Layers size={28} aria-hidden="true" /><h3>No activity in this selection</h3><p>Try a wider date range or remove a filter.</p></div>}
        {mobile && chartPages > 1 && <nav className="analytics-chart-pagination" aria-label="Chart periods"><button aria-label="Previous chart periods" disabled={!activeChartPage} onClick={() => setChartPage(activeChartPage - 1)}><ChevronLeft size={18} /></button><span>{visibleData[0]?.label} – {visibleData[visibleData.length - 1]?.label}<small>{activeChartPage + 1} of {chartPages}</small></span><button aria-label="Next chart periods" disabled={activeChartPage === chartPages - 1} onClick={() => setChartPage(activeChartPage + 1)}><ChevronRight size={18} /></button></nav>}
        <details className="analytics-chart-data"><summary>View numbers by period</summary><div className="analytics-data-table">{data.map(d => <button key={d.key} onClick={() => selectBucket(d.key)}><span>{d.label}</span><span>{allocated ? "" : `Income ${rupees(Math.round(d.income * 100))} · `}Expenses {rupees(Math.round(d.expense * 100))}{!allocated && ` · Net investments ${rupees(Math.round(d.invested * 100))}`}</span></button>)}</div></details>
      </article>
      <aside className="analytics-side dashboard-panel" id="analytics-breakdown" tabIndex={-1} aria-label="Spending breakdown">
        <div className="analytics-card-heading"><h2>Where it went</h2><span className="analytics-breakdown-total">{rupees(spent)}</span></div>
        <div className="analytics-breakdown-tabs" role="group" aria-label="Break down spending by">{[["category", "Category", "Cat"], ["subcategory", "Subcategory", "Sub"], ["account", "Account", "Acct"], ["payment", "Payment mode", "Mode"]].map(([value, label, short]) => <button key={value} aria-label={label} aria-pressed={breakdownBy === value} onClick={() => { setBreakdownBy(value); setExpandedBreakdown(false); }}>{mobile ? short : label}</button>)}</div>
        <div className="analytics-breakdown-content">
          {breakdownRows.length ? (expandedBreakdown ? breakdownRows : breakdownRows.slice(0, 5)).map(([name, value]) => <button className="analytics-breakdown-row" key={name} onClick={() => selectDrill(`${breakdownBy === "payment" ? "Payment mode" : breakdownBy[0].toUpperCase() + breakdownBy.slice(1)} breakdown: ${name}`, t => t.type === "EXPENSE" && !isAdjustment(t) && breakdownKey(t) === name)}>
            {breakdownBy === "category" ? <img src={iconFor(name)} alt="" /> : <span className="analytics-breakdown-icon"><Layers size={18} aria-hidden="true" /></span>}
            <span>{name}</span><b>{rupees(value)}</b><small>{spent ? (value / spent * 100).toFixed(1) : 0}%</small><ArrowRight size={14} aria-hidden="true" /><progress aria-label={`${name} share`} max={spent || 1} value={value} />
          </button>) : <div className="analytics-empty"><Layers size={26} aria-hidden="true" /><h3>No spending to break down</h3><p>Choose another date range or clear your filters.</p></div>}
          {breakdownRows.length > 5 && <button className="analytics-text-button" onClick={() => setExpandedBreakdown(!expandedBreakdown)}>{expandedBreakdown ? "Show top 5" : `Show all (${breakdownRows.length})`}</button>}
        </div>
      </aside>
    </div>

    <article className="dashboard-panel analytics-transaction-panel" id="analytics-transactions" tabIndex={-1} aria-label="Matching transactions">
      <div className="analytics-card-heading"><div className="analytics-transactions-title"><h2>{allocated ? "Event expenses" : mobile ? "Transactions" : "Matching transactions"}</h2><span className="analytics-count">{matching.length} {matching.length === 1 ? "entry" : "entries"}</span></div>
        {drill && <div className="analytics-selection-banner"><span>{drill.label}</span><button className="analytics-reset" onClick={resetDrill}>Show all in this report</button></div>}
      </div>
      {allocated && <p className="analytics-helper">Only assigned amounts count toward this event. Full expenses are shown underneath.</p>}
      {!matching.length && <div className="analytics-empty"><Layers size={28} aria-hidden="true" /><h3>No {allocated ? "expenses" : "transactions"} match these filters</h3><p>Try removing an account, category, or tag filter, or choose a wider date range.</p><button className="analytics-empty-reset" disabled={!filterCount && !drill} onClick={() => { resetFilters(); resetDrill(); }}>Clear filters</button></div>}
      {matching.slice(0, limit).map(t => <button className="analytics-transaction" key={t.id} onClick={() => onSelectTransaction(t)}>
        <img src={iconFor(t.category || "")} alt="" /><span><strong>{t.note || t.category || t.type}</strong><small>{[format(new Date(t.date), "d MMM yyyy"), t.category, t.subcategory, t.scope, isAdjustment(t) ? "Balance adjustment" : t.type === "TRANSFER" ? "Transfer" : ""].filter(Boolean).join(" · ")}</small></span>
        <span className={`analytics-transaction-amount ${t.type === "INCOME" ? "positive" : t.type === "EXPENSE" ? "negative" : ""}`}>{allocated ? "" : t.type === "INCOME" ? "+" : t.type === "EXPENSE" ? "−" : ""}{rupees(amount(t))}{allocated && <><em> allocated</em><small>{rupees(t.amountMinor)} full expense</small></>}</span>
      </button>)}
      {matching.length > limit && <button className="analytics-text-button" onClick={() => setLimit(limit + 20)}>Show more transactions</button>}
    </article>

    <Dialog open={aboutOpen} onClose={() => setAboutOpen(false)} fullWidth maxWidth="sm" aria-labelledby="analytics-about-title" className="analytics-about-dialog">
      <DialogTitle id="analytics-about-title"><span>About these numbers</span><button aria-label="Close about these numbers" onClick={() => setAboutOpen(false)}><X size={18} /></button></DialogTitle>
      <DialogContent><ul>
        {allocated && <li>Only the amount assigned to this event is counted. Partial allocations do not change the full account debit.</li>}
        <li>Manual balance adjustments are excluded from income, expenses, comparisons, and budget pacing. Net adjustments in this selection: <strong>{rupees(totals.adjustments)}</strong>.</li>
        {!allocated && <><li>Current portfolio value is <strong>{rupees(portfolio)}</strong> across all active investment accounts, independent of historical report filters.</li><li>Net investments are contributions minus withdrawals. Transfers between investment accounts are excluded.</li><li>The monthly budget tracks the current ledger-wide cycle, independently of report filters.</li></>}
        <li>Personal and Family are transaction tags, not separate accounts.</li>
      </ul></DialogContent>
    </Dialog>
  </section>;
}
