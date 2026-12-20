import { useState } from "react";
import { useFinance, type Transaction } from "../../state/FinanceStore";
import { categoryImages, rupees, type Preferences, type Space } from "../../state/preferences";
import { TransactionDetailScreen } from "../transactions/TransactionDetailScreen";
import { billDueThisMonth, billPaidThisMonth, type RecurringBill } from "../../domain/bills";
import { EyeOff, Settings } from "lucide-react";

type Props={prefs:Preferences;space:Space;onSpace:(s:Space)=>void;onPrivacy:()=>void;onAdd:(category?:string)=>void;onHistory:()=>void;onSettings?:()=>void;workspaceId?:string};
export function HomeScreen({prefs,onAdd,onHistory,onSettings,workspaceId}:Props) {
 const {transactions,accounts}=useFinance();
 const [filter,setFilter]=useState<"All"|"Expenses"|"Income">("All");
 const [selected,setSelected]=useState<Transaction|null>(null);
 if(selected)return <TransactionDetailScreen prefs={prefs} transaction={selected} accounts={accounts} onBack={()=>setSelected(null)}/>;
 const now=new Date(), week=new Date(now);week.setHours(0,0,0,0);week.setDate(week.getDate()-(week.getDay()+6)%7);
 const ledger=[...transactions].sort((a,b)=>b.date.localeCompare(a.date));
 const spending=ledger.filter(t=>t.type==="EXPENSE"&&new Date(t.date)<=now);
 const cycle=new Date(now.getFullYear(),now.getMonth(),prefs.cycleStartDay??1); if(cycle>now)cycle.setMonth(cycle.getMonth()-1); const monthly=spending.filter(t=>new Date(t.date)>=cycle);
 const month=monthly.reduce((s,t)=>s+t.amountMinor,0);
 const weekly=spending.filter(t=>new Date(t.date)>=week);
 const today=spending.filter(t=>new Date(t.date).toDateString()===now.toDateString()).reduce((s,t)=>s+t.amountMinor,0);
 const display=(n:number)=>prefs.privacy?"••••":rupees(n);
 const categories=Object.entries(monthly.reduce<Record<string,number>>((acc,t)=>{const k=t.category||"Other";acc[k]=(acc[k]||0)+t.amountMinor;return acc},{})).sort((a,b)=>b[1]-a[1]).slice(0,3);
 let bills:RecurringBill[]=[];
 try{bills=JSON.parse(localStorage.getItem("meown-bills-"+workspaceId)||"[]")}catch{/* Ignore invalid local bill data. */}
 const recent=ledger.filter(t=>filter==="All"||t.type===(filter==="Expenses"?"EXPENSE":"INCOME")).slice(0,10);
 const days=Object.entries(ledger.reduce<Record<string,Transaction[]>>((out,t)=>{const day=t.date.slice(0,10);(out[day]??=[]).push(t);return out},{})).sort(([a],[b])=>b.localeCompare(a));
 const row=(t:Transaction)=><button className="dashboard-row" key={t.id} onClick={()=>setSelected(t)}><img src={prefs.categoryIcons?.[t.category||""]||categoryImages[t.category||""]||"/assets/image_8.png"} alt=""/><span><strong>{t.note||t.category||t.type}</strong><small>{[t.category,t.subcategory,t.scope,new Date(t.date).toLocaleString("en-IN",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})].filter(Boolean).join(" · ")}</small></span><b className={t.type==="INCOME"?"positive":"negative"}>{t.type==="INCOME"?"+":t.type==="EXPENSE"?"−":""}{display(t.amountMinor)}</b></button>;
 return <section className="home-screen dashboard-page">
   <p className="dashboard-period">{now.toLocaleDateString("en-IN",{month:"long",year:"numeric"})} overview</p>
   <div className="dashboard-kpis">
    <article><div><span>Monthly spending</span><strong>{display(month)}</strong><small>{prefs.budget?Math.round(month/(prefs.budget*100)*100)+"% of "+rupees(prefs.budget*100)+" budget":"Budget unset"}</small></div><img src="/assets/dashboard-spending.png" alt=""/></article>
    <article><div><span>This week</span><strong>{display(weekly.reduce((s,t)=>s+t.amountMinor,0))}</strong><small>{weekly.length} expenses logged</small></div><img src="/assets/dashboard-week.png" alt=""/></article>
    <article><div><span>Remaining budget</span><strong>{prefs.budget?display(Math.round(prefs.budget*100)-month):"Budget unset"}</strong><small>{new Date(now.getFullYear(),now.getMonth()+1,0).getDate()-now.getDate()} days left in {now.toLocaleDateString("en-IN",{month:"short"})}</small></div><img src="/assets/dashboard-peek.png" alt=""/></article>
   </div>
   <div className="dashboard-mobile"><div className="dashboard-dark"><div className="dashboard-dark-top"><span>meowntracker</span><EyeOff size={18}/></div><strong>Spent today: {display(today)}</strong><button onClick={()=>onAdd()}>+ Log</button></div>
   <div className="dashboard-mobile-period"><span>{now.toLocaleDateString("en-IN",{month:"short",year:"numeric"})} · All spending</span><button onClick={onSettings} aria-label="Settings"><Settings size={20}/></button></div>
   <div className="quick-log-strip"><strong>Quick log</strong><div className="quick-log-items">{["Food","Groceries","Transport","Housing & Bills"].filter(n=>n in prefs.expenses).map(n=><button key={n} onClick={()=>onAdd(n)}><img src={prefs.categoryIcons?.[n]||categoryImages[n]} alt="" width={44} height={44}/>{n==="Housing & Bills"?"Bills":n}</button>)}</div></div>
   <div className="dashboard-day-ledger">{days.map(([day,entries])=><section key={day}><header><strong>{new Date(day+"T12:00:00").toLocaleDateString("en-IN",{weekday:"long",month:"short",day:"numeric"})}</strong><span>{display(entries.filter(t=>t.type==="EXPENSE").reduce((s,t)=>s+t.amountMinor,0))}</span></header>{entries.map(row)}</section>)}</div></div>
   {prefs.alerts&&prefs.budget>0&&month>prefs.budget*100&&<p role="status">Monthly budget exceeded</p>}
   <div className="dashboard-columns"><section className="dashboard-panel"><header><h2>Recent transactions</h2><div className="dashboard-filters">{(["All","Expenses","Income"] as const).map(f=><button key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f}</button>)}</div></header>
   {!recent.length&&<p className="muted">No transactions yet.</p>}
   {recent.map(row)}<button className="dashboard-view-all" onClick={onHistory}>View all transactions →</button>
   </section><aside className="dashboard-side"><section className="dashboard-panel"><h2>Top categories</h2>
     {categories.length?categories.map(([n,v])=><div className="dashboard-category" key={n}><img src={prefs.categoryIcons?.[n]||categoryImages[n]||"/assets/image_8.png"} width={36} height={36} alt=""/><span>{n}</span><b>{display(v)}</b></div>):<p className="muted">No spending this month.</p>}
   </section><section className="dashboard-bills"><h2>Scheduled bills</h2><strong>{display(bills.filter(b=>b.active&&!billPaidThisMonth(b,now)&&billDueThisMonth(b,now)).reduce((s,b)=>s+b.amount*100,0))} due</strong>{bills.filter(b=>b.active&&!billPaidThisMonth(b,now)&&billDueThisMonth(b,now)).slice(0,3).map(b=><small key={b.name}>{b.name}</small>)}</section></aside></div>
 </section>;
}
