import { useMemo, useState } from "react";
import { useFinance } from "../../shared/finance/FinanceProvider";
const money = (minor: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(minor / 100);
export function AnalyticsScreen() { const { transactions } = useFinance(); const [period, setPeriod] = useState<"daily" | "weekly" | "monthly">("monthly"); const [year, setYear] = useState(new Date().getFullYear()); const thisYear=new Date().getFullYear();
 const years=Array.from(new Set([thisYear,thisYear-1,...transactions.map(t=>new Date(t.date).getFullYear())])).sort((a,b)=>b-a);
 const data=useMemo(()=>{
   const buckets=new Map<string,{label:string;income:number;expense:number}>();
   const day=new Date(year,0,1,12);
   while(day.getFullYear()===year){
     const date=new Date(day);
     if(period==="monthly")date.setDate(1);
     if(period==="weekly")date.setDate(date.getDate()-(date.getDay()+6)%7);
     const label=date.toLocaleDateString("en-IN",period==="monthly"?{month:"short"}:{month:"short",day:"numeric"});
     if(!buckets.has(label))buckets.set(label,{label,income:0,expense:0});
     day.setDate(day.getDate()+1);
   }
   for(const item of transactions){
     const date=new Date(item.date);
     if(date.getFullYear()!==year||item.type==="TRANSFER")continue;
     if(period==="weekly")date.setDate(date.getDate()-(date.getDay()+6)%7);
     const label=date.toLocaleDateString("en-IN",period==="monthly"?{month:"short"}:{month:"short",day:"numeric"});
     const bucket=buckets.get(label);
     if(bucket)bucket[item.type==="INCOME"?"income":"expense"]+=item.amountMinor;
   }
   return [...buckets.values()];
 },[period,transactions,year]);
 const income = data.reduce((sum, item) => sum + item.income, 0); const expense = data.reduce((sum, item) => sum + item.expense, 0); const breakdown=Object.entries(transactions.filter(t=>t.type==="EXPENSE"&&new Date(t.date).getFullYear()===year).reduce<Record<string,number>>((a,t)=>{const n=t.category||"Other";a[n]=(a[n]||0)+t.amountMinor;return a},{})).sort((a,b)=>b[1]-a[1]); const max = Math.max(...data.flatMap((item) => [item.income, item.expense]), 1); return <section className="analytics-screen"><div className="analytics-controls"><div><span className="eyebrow">CASHFLOW & YEARLY ANALYTICS</span><h2>See the pattern</h2><p className="muted">Compare your income and spending over time.</p></div><div className="analytics-selects"><select value={period} onChange={(event) => setPeriod(event.target.value as typeof period)}><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select><select value={year} onChange={(event) => setYear(Number(event.target.value))}>{years.map(y=><option key={y}>{y}</option>)}</select></div></div><div className="analytics-kpis"><article className="analytics-income"><span>Overall yearly income</span><strong>{money(income)}</strong></article><article className="analytics-expense"><span>Overall yearly expenses</span><strong>{money(expense)}</strong></article><article className="analytics-net"><span>Yearly net cashflow</span><strong>{money(income - expense)}</strong></article></div><article className="analytics-chart-card"><div className="chart-heading"><h3>{period[0].toUpperCase() + period.slice(1)} income vs. expenses ({year})</h3><div><span className="legend income-dot">Income</span><span className="legend expense-dot">Expenses</span></div></div><div className="chart-bars" style={{gridTemplateColumns:"repeat("+data.length+", minmax(32px,1fr))"}}>{data.map((item) => <div className="chart-column" key={item.label}><div className="bars"><i className="income-bar" style={{ height: `${item.income ? Math.max(item.income / max * 100, 4) : 0}%` }} /><i className="expense-bar" style={{ height: `${item.expense ? Math.max(item.expense / max * 100, 4) : 0}%` }} /></div><small>{item.label}</small></div>)}</div></article><article className="dashboard-panel analytics-breakdown"><h2>Yearly breakdown</h2>{breakdown.length?breakdown.map(([n,v])=><div key={n}><span>{n}</span><b>{money(v)} ? {expense?Math.round(v/expense*100):0}%</b><progress max={expense||1} value={v}/></div>):<p>No expenses for this year.</p>}</article></section>; }
