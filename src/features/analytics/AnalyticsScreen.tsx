import { useMemo, useState } from "react";
import { BarChart, Bar, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { ArrowDownLeft, ArrowUpRight, TrendingUp } from "lucide-react";
import useMediaQuery from "@mui/material/useMediaQuery";
import { AppSelect } from "../../shared/ui/AppSelect";
import { useFinance } from "../../shared/finance/FinanceProvider";
import { categoryImages, type Preferences } from "../../shared/models/preferences";
import { rupees } from "../../shared/formatMoney";

type Period = "daily" | "weekly" | "monthly";
export function AnalyticsScreen({ prefs }: { prefs: Preferences }) {
  const mobile = useMediaQuery("(max-width:760px)");
  const { transactions, accounts } = useFinance();
  const [period, setPeriod] = useState<Period>("monthly");
  const [now] = useState(() => new Date());
  const [year, setYear] = useState(now.getFullYear());
  const [scope, setScope] = useState("all");
  const thisYear = now.getFullYear();
  const years = [...new Set([thisYear, thisYear - 1, ...transactions.map(t => new Date(t.date).getFullYear())])].sort((a,b) => b-a);
  const investmentIds = new Set(accounts.filter(a => a.type === "investment").map(a => a.id));
  const scoped = transactions.filter(t => (scope === "all" || t.scope === scope));
  const entries = scoped.filter(t => new Date(t.date).getFullYear() === year);
  const income = entries.filter(t => t.type === "INCOME").reduce((s,t) => s+t.amountMinor,0);
  const expense = entries.filter(t => t.type === "EXPENSE").reduce((s,t) => s+t.amountMinor,0);
  const invested = entries.filter(t => t.type === "TRANSFER" && investmentIds.has(t.destinationAccountId || "") && !investmentIds.has(t.sourceAccountId || "")).reduce((s,t) => s+t.amountMinor,0);
  const portfolio = accounts.filter(a => !a.archived && a.type === "investment").reduce((s,a) => s+a.currentBalanceMinor,0);
  const breakdown = Object.entries(entries.filter(t => t.type === "EXPENSE").reduce<Record<string,number>>((out,t) => { const key=t.category || "Other"; out[key]=(out[key] || 0)+t.amountMinor; return out; },{})).sort((a,b) => b[1]-a[1]);
  const paymentMix = Object.entries(entries.filter(t => t.type === "EXPENSE").reduce<Record<string,number>>((out,t) => { const account=accounts.find(a => a.id===t.sourceAccountId); const key=account?.paymentModes.find(m => m.id===t.paymentModeId)?.name || (account?.type === "cash" ? "Cash" : "Other"); out[key]=(out[key] || 0)+t.amountMinor; return out; },{})).sort((a,b) => b[1]-a[1]);
  const cycle = new Date(now.getFullYear(),now.getMonth(),prefs.cycleStartDay ?? 1);
  if(cycle > now) cycle.setMonth(cycle.getMonth()-1);
  const cycleExpense = scoped.filter(t => t.type === "EXPENSE" && new Date(t.date)>=cycle && new Date(t.date)<=now).reduce((s,t)=>s+t.amountMinor,0);
  const data = useMemo(() => {
    const buckets = new Map<string,{label:string;income:number;expense:number;invested:number}>();
    function key(date:Date) {
      const d=new Date(date);
      if(period==="monthly") return d.toLocaleDateString("en-IN",{month:"short"});
      if(period==="weekly") d.setDate(d.getDate()-(d.getDay()+6)%7);
      return d.toLocaleDateString("en-IN",{month:"short",day:"numeric"});
    }
    for(const d=new Date(year,0,1,12);d.getFullYear()===year;d.setDate(d.getDate()+1)) {
      const label=key(d); if(!buckets.has(label)) buckets.set(label,{label,income:0,expense:0,invested:0});
    }
    const investments=new Set(accounts.filter(a=>a.type==="investment").map(a=>a.id));
    for(const t of transactions) {
      if(new Date(t.date).getFullYear()!==year || (scope!=="all" && t.scope!==scope)) continue;
      const bucket=buckets.get(key(new Date(t.date))); if(!bucket) continue;
      if(t.type==="INCOME") bucket.income+=t.amountMinor/100;
      if(t.type==="EXPENSE") bucket.expense+=t.amountMinor/100;
      if(t.type==="TRANSFER" && investments.has(t.destinationAccountId||"") && !investments.has(t.sourceAccountId||"")) bucket.invested+=t.amountMinor/100;
    }
    return [...buckets.values()];
  },[accounts,transactions,period,year,scope]);
  return <section className="analytics-screen analytics-design">
    <p className="analytics-description">Spending, income, and investments tracked separately · Respects your Settings</p>
    <div className="analytics-controls"><div className="segmented-control" aria-label="Analytics space">{["all","personal","family"].map(s=><button key={s} aria-pressed={scope===s} onClick={()=>setScope(s)}>{s}</button>)}</div><div className="segmented-control" aria-label="Chart period">{(["daily","weekly","monthly"] as const).map(p=><button key={p} aria-pressed={period===p} onClick={()=>setPeriod(p)}>{p}</button>)}</div><div className="analytics-year"><AppSelect aria-label="Analytics year" value={year} onChange={e=>setYear(Number(e.target.value))}>{years.map(y=><option key={y} value={y}>{y}</option>)}</AppSelect></div></div>
    <div className="analytics-kpis"><article className="analytics-income"><span>Yearly Income <ArrowDownLeft size={20}/></span><strong>{rupees(income)}</strong><small>Excludes investment transfers</small></article><article className="analytics-expense"><span>Yearly Expenses <ArrowUpRight size={20}/></span><strong>{rupees(expense)}</strong><small>{income?Math.round(expense/income*100)+"% of income":"No income recorded"}</small></article><article className="analytics-net"><span>Net Cashflow</span><strong className={income-expense>=0?"positive":"negative"}>{rupees(income-expense)}</strong><small>Before investing</small></article><article className="analytics-investments"><span>Investments <TrendingUp size={20}/></span><strong>{rupees(invested)}</strong><small>Transferred in · Portfolio {rupees(portfolio)}</small></article></div>
    <article className="analytics-pacing"><div><h3>Monthly Target Pacing <span>Cycle: day {prefs.cycleStartDay ?? 1}</span></h3><p>{prefs.budget ? `Current cycle spent ${rupees(cycleExpense)} of ${rupees(prefs.budget*100)} target (${rupees(Math.max(0,prefs.budget*100-cycleExpense))} remaining)` : "Set a monthly spending target in Settings to track your pacing."}</p></div><progress aria-label="Current spending target" max={prefs.budget*100||1} value={Math.min(cycleExpense,prefs.budget*100||0)}/></article>
    <div className="analytics-columns"><article className="analytics-chart-card"><h2>{period[0].toUpperCase()+period.slice(1)} Cashflow & Investments ({year})</h2><div className="chart-legend">{mobile&&period==="monthly"&&<small>Jul–Dec</small>}<span className="income-dot legend">Income</span><span className="expense-dot legend">Expenses</span><span className="invested-dot legend">Invested</span></div><div className="cashflow-chart" role="img" aria-label={`${period} income, expenses and investment transfers for ${year}`}><div style={{width:period==="monthly"?"100%":Math.max(600,data.length*32),height:270}}><ResponsiveContainer width="100%" height="100%"><BarChart data={mobile && period==="monthly" ? data.slice(-6) : data} margin={{top:24,right:4,left:0,bottom:0}}><CartesianGrid vertical={false} stroke="#eeeeea"/><XAxis dataKey="label" tickLine={false} axisLine={false} tick={{fontSize:10}} interval={period==="monthly"?0:undefined}/><YAxis hide/><Tooltip formatter={value=>rupees(Math.round(Number(value)*100))} cursor={{fill:"#f5f5f3"}}/><Bar dataKey="income" name="Income" fill="#15803d" radius={[5,5,0,0]} maxBarSize={12}/><Bar dataKey="expense" name="Expenses" fill="#c81e1e" radius={[5,5,0,0]} maxBarSize={12}/><Bar dataKey="invested" name="Invested" fill="#fde047" radius={[5,5,0,0]} maxBarSize={12}/></BarChart></ResponsiveContainer></div></div>{!entries.length&&<p className="chart-empty">No transactions for {year}. Your cashflow will appear here.</p>}</article>
    <aside className="analytics-side"><article className="dashboard-panel"><h2>Category Breakdown</h2>{breakdown.length?breakdown.map(([name,value])=><div className="dashboard-category" key={name}><img src={prefs.categoryIcons?.[name]||categoryImages[name]||"/assets/image_8.png"} alt=""/><span>{name}<small>{expense?Math.round(value/expense*100):0}% of spending</small></span><b>{rupees(value)}</b></div>):<p className="muted">No expenses for this year.</p>}</article><article className="dashboard-panel payment-mix"><h2>Payment Mode Mix</h2><p className="muted">Bank, Cash & Card modes only<br/>(Investments excluded)</p>{paymentMix.length?paymentMix.map(([name,value])=><div key={name}><span>{name}<small>{expense?Math.round(value/expense*100):0}%</small></span><progress aria-label={name+" spending share"} max={expense||1} value={value}/></div>):<p className="muted">No payment activity yet.</p>}</article></aside></div>
  </section>;
}
