import { useState } from "react";
import { useFinance } from "../../shared/finance/FinanceProvider";
import type { Transaction } from "../../shared/models/finance";
import { rupees } from "../../shared/formatMoney";
import { categoryImages, type Preferences, type Space } from "../../shared/models/preferences";
import type { Schedule } from "../../shared/models/schedule";
import { Eye, EyeOff, ReceiptText, Settings } from "lucide-react";

type Props={prefs:Preferences;space:Space;onSpace:(s:Space)=>void;onPrivacy:()=>void;onAdd:(category?:string)=>void;onHistory:()=>void;onSettings?:()=>void;schedules:Schedule[];onSelectTransaction:(transaction:Transaction)=>void};
export function HomeScreen({prefs,onAdd,onHistory,onSettings,onPrivacy,schedules,onSelectTransaction}:Props) {
 const {transactions}=useFinance();
 const [filter,setFilter]=useState<"All"|"Expenses"|"Income">("All");
 const [now]=useState(()=>new Date()); const week=new Date(now);week.setHours(0,0,0,0);week.setDate(week.getDate()-(week.getDay()+6)%7);
 const ledger=[...transactions].sort((a,b)=>b.date.localeCompare(a.date));
 const spending=ledger.filter(t=>t.type==="EXPENSE"&&new Date(t.date)<=now);
 const cycle=new Date(now.getFullYear(),now.getMonth(),prefs.cycleStartDay??1); if(cycle>now)cycle.setMonth(cycle.getMonth()-1); const monthly=spending.filter(t=>new Date(t.date)>=cycle);
 const month=monthly.reduce((s,t)=>s+t.amountMinor,0);
 const weekly=spending.filter(t=>new Date(t.date)>=week);
 const today=spending.filter(t=>new Date(t.date).toDateString()===now.toDateString()).reduce((s,t)=>s+t.amountMinor,0);
 const display=(n:number)=>prefs.privacy?"••••":rupees(n);
 const categories=Object.entries(monthly.reduce<Record<string,number>>((acc,t)=>{const k=t.category||"Other";acc[k]=(acc[k]||0)+t.amountMinor;return acc},{})).sort((a,b)=>b[1]-a[1]).slice(0,3);
 const upcoming=schedules.filter(item=>item.active&&item.type==="EXPENSE"&&item.nextDueDate<=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-31`);
 const recent=ledger.filter(t=>filter==="All"||t.type===(filter==="Expenses"?"EXPENSE":"INCOME")).slice(0,10);
 const days=Object.entries(ledger.reduce<Record<string,Transaction[]>>((out,t)=>{const day=t.date.slice(0,10);(out[day]??=[]).push(t);return out},{})).sort(([a],[b])=>b.localeCompare(a));
 const row=(t:Transaction)=><button className="dashboard-row" key={t.id} onClick={()=>onSelectTransaction(t)}><img src={prefs.categoryIcons?.[t.category||""]||categoryImages[t.category||""]||"/assets/image_8.png"} alt=""/><span><strong>{t.note||t.category||t.type}</strong><small>{[t.category,t.subcategory,t.scope,new Date(t.date).toLocaleString("en-IN",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})].filter(Boolean).join(" · ")}</small></span><b className={t.type==="INCOME"?"positive":"negative"}>{t.type==="INCOME"?"+":t.type==="EXPENSE"?"−":""}{display(t.amountMinor)}</b></button>;
 return <section className="home-screen dashboard-page">
   <div className="dashboard-intro"><p className="dashboard-period">{now.toLocaleDateString("en-IN",{month:"long",year:"numeric"})} overview</p><button className="privacy-button" onClick={onPrivacy} aria-pressed={prefs.privacy}>{prefs.privacy ? <Eye size={16}/> : <EyeOff size={16}/>} {prefs.privacy?"Show amounts":"Hide amounts"}</button></div>
   <div className="dashboard-kpis">
    <article className="monthly-spending"><div className="spending-heading"><span>Monthly spending</span><small>This week: {display(weekly.reduce((s,t)=>s+t.amountMinor,0))} · {weekly.length} entries</small></div><div className="spending-amount"><strong>{display(month)}</strong><small>{prefs.budget?"of "+display(prefs.budget*100)+" budget":"Set a budget in Settings"}</small></div><progress aria-label="Monthly budget used" max={prefs.budget*100||1} value={Math.min(month,prefs.budget*100||0)}/><div className="spending-foot"><small>{prefs.budget?Math.round(month/(prefs.budget*100)*100)+"% used":"Budget unset"}</small><small>Avg {display(Math.round(month/Math.max(1,Math.floor((now.getTime()-cycle.getTime())/86400000)+1)))} / day</small></div></article>
    <article className="remaining-budget"><div><span>Remaining budget</span><strong>{prefs.budget?display(Math.round(prefs.budget*100)-month):"Budget unset"}</strong><progress aria-label="Remaining budget" max={prefs.budget*100||1} value={Math.max(0,prefs.budget*100-month)}/><small>{new Date(now.getFullYear(),now.getMonth()+1,0).getDate()-now.getDate()} days left in {now.toLocaleDateString("en-IN",{month:"short"})}</small></div><img src="/assets/dashboard-peek.png" alt=""/></article>
   </div>
   <div className="dashboard-mobile"><div className="dashboard-dark"><div className="dashboard-dark-top"><span>meowntracker</span><button className="mobile-privacy" onClick={onPrivacy} aria-label={prefs.privacy?"Show amounts":"Hide amounts"}>{prefs.privacy?<Eye size={18}/>:<EyeOff size={18}/>}</button></div><strong>Spent today: {display(today)}</strong><button onClick={()=>onAdd()}>+ Log</button></div>
   <div className="dashboard-mobile-period"><span>{now.toLocaleDateString("en-IN",{month:"short",year:"numeric"})} · All spending</span><button onClick={onSettings} aria-label="Settings"><Settings size={20}/></button></div>
   <div className="quick-log-strip"><strong>Quick log</strong><div className="quick-log-items">{["Food","Groceries","Transport","Housing & Bills"].filter(n=>n in prefs.expenses).map(n=><button key={n} onClick={()=>onAdd(n)}><img src={prefs.categoryIcons?.[n]||categoryImages[n]} alt="" width={44} height={44}/>{n==="Housing & Bills"?"Bills":n}</button>)}</div></div>
   <div className="dashboard-day-ledger">{!days.length&&<p className="muted">No transactions yet. Tap Log to add your first entry.</p>}{days.map(([day,entries])=><section key={day}><header><strong>{new Date(day+"T12:00:00").toLocaleDateString("en-IN",{weekday:"long",month:"short",day:"numeric"})}</strong><span>{display(entries.filter(t=>t.type==="EXPENSE").reduce((s,t)=>s+t.amountMinor,0))}</span></header>{entries.map(row)}</section>)}</div></div>
   {prefs.alerts&&prefs.budget>0&&month>prefs.budget*100&&<p role="status">Monthly budget exceeded</p>}
   <div className="dashboard-columns"><section className="dashboard-panel"><header><h2>Recent transactions</h2><div className="dashboard-filters">{(["All","Expenses","Income"] as const).map(f=><button key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f}</button>)}</div></header>
   {!recent.length&&<div className="designed-empty"><ReceiptText size={28}/><h3>Your ledger starts here</h3><p>Log your first transaction to see your recent activity.</p><button className="primary-button" onClick={()=>onAdd()}>Add transaction</button></div>}
   {recent.map(row)}<button className="dashboard-view-all" onClick={onHistory}>View all transactions →</button>
   </section><aside className="dashboard-side"><section className="dashboard-panel"><h2>Top categories</h2>
     {categories.length?categories.map(([n,v])=><div className="dashboard-category" key={n}><img src={prefs.categoryIcons?.[n]||categoryImages[n]||"/assets/image_8.png"} width={36} height={36} alt=""/><span>{n}</span><b>{display(v)}</b></div>):<p className="muted">No spending this month.</p>}
   </section><section className="dashboard-bills"><header><h2>Scheduled</h2><span>Auto-record</span></header><strong>{display(upcoming.reduce((s,item)=>s+item.amountMinor,0))} due</strong>{upcoming.slice(0,3).map(item=><small key={item.id}>{item.name}</small>)}</section></aside></div>
 </section>;
}
