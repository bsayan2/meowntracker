import { useEffect, useState } from "react";
import { useFinance } from "../../state/FinanceStore";
import { rupees, type Preferences } from "../../state/preferences";
import { billDueThisMonth, billMonth, billPaidThisMonth, type RecurringBill } from "../../domain/bills";

export function ScheduledScreen({workspaceId,prefs}:{workspaceId:string;prefs:Preferences}) {
 const {accounts}=useFinance();
 const key="meown-bills-"+workspaceId;
 const [items,setItems]=useState<RecurringBill[]>(()=>{try{return JSON.parse(localStorage.getItem(key)||"[]")}catch{return []}});
 const [filter,setFilter]=useState<"All"|"Upcoming"|"Paid">("All");
 const [open,setOpen]=useState(false),[name,setName]=useState(""),[amount,setAmount]=useState(""),[due,setDue]=useState(""),[account,setAccount]=useState(""),[mode,setMode]=useState(""),[sub,setSub]=useState(""),[auto,setAuto]=useState(false);
 useEffect(()=>{localStorage.setItem(key,JSON.stringify(items))},[key,items]);
 function add(e:React.FormEvent) {
  e.preventDefault();
  if(!name.trim()||!due||!Number.isFinite(Number(amount))||Number(amount)<=0)return;
  setItems(old=>[...old,{id:crypto.randomUUID(),name:name.trim(),amount:Number(amount),cadence:"Monthly",active:true,due,paid:false,accountId:account,modeId:mode,subcategory:sub.trim(),autopay:auto}]);
  setName("");setAmount("");setDue("");setAccount("");setMode("");setSub("");setAuto(false);setOpen(false);
 }
 const now=new Date();
 const month=items.filter(b=>b.active&&billDueThisMonth(b,now));
 const upcoming=month.filter(b=>!billPaidThisMonth(b,now)), paid=month.filter(b=>billPaidThisMonth(b,now));
 const total=(list:RecurringBill[])=>Math.round(list.reduce((s,b)=>s+b.amount,0)*100);
 const breakdown=Object.entries(upcoming.reduce<Record<string,number>>((a,b)=>{const n=b.subcategory||"Other";a[n]=(a[n]||0)+b.amount*100;return a},{}));
 return <section className="scheduled-screen">
  <div className="section-heading"><div><h2>Scheduled bills</h2><p className="muted">Track recurring bills and payment status.</p></div><button className="primary-button" onClick={()=>setOpen(!open)}>+ Add bill</button></div>
  {open&&<form className="account-form" onSubmit={add}><h3>Add recurring bill</h3>
   <label>Bill name<input required value={name} onChange={e=>setName(e.target.value)}/></label>
   <label>Amount (INR)<input required type="number" min=".01" step=".01" value={amount} onChange={e=>setAmount(e.target.value)}/></label>
   <label>Due date<input required type="date" value={due} onChange={e=>setDue(e.target.value)}/></label>
   <label>Account<select value={account} onChange={e=>{setAccount(e.target.value);setMode("")}}><option value="">Choose account</option>{accounts.filter(a=>!a.archived&&a.type!=="investment").map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
   <label>Payment mode<select value={mode} onChange={e=>setMode(e.target.value)}><option value="">Choose mode</option>{accounts.find(a=>a.id===account)?.paymentModes.filter(m=>m.enabled).map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
   <label>Subcategory<input value={sub} onChange={e=>setSub(e.target.value)} placeholder="Rent"/></label>
   <label><input type="checkbox" checked={auto} onChange={e=>setAuto(e.target.checked)}/> Autopay enabled</label>
   <button className="primary-button">Save bill</button><button type="button" onClick={()=>setOpen(false)}>Cancel</button>
  </form>}
  <div className="ledger-summary"><article>Due this month<strong>{rupees(total(upcoming))}</strong><small>{upcoming.length} bills remaining</small></article>
   <article>Paid this month<strong>{rupees(total(paid))}</strong><small>{paid.length} bills settled</small></article>
   <article>Autopay active<strong>{month.filter(b=>b.autopay).length} of {month.length}</strong></article></div>
  <div className="dashboard-filters">{(["All","Upcoming","Paid"] as const).map(f=><button key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f}</button>)}</div>
  <div className="dashboard-columns"><section className="dashboard-panel"><h2>Recurring schedule</h2>
   {!items.length&&<p className="muted">No scheduled bills yet.</p>}
   {items.filter(b=>filter==="All"||(filter==="Paid"?billPaidThisMonth(b,now):!billPaidThisMonth(b,now))).map(b=><div className="schedule-row" key={b.id}>
    <img src="/assets/image_3.png" width={36} height={36} alt=""/>
    <div><strong>{b.name}</strong><small>{[(billDueThisMonth(b,now)?.toLocaleDateString("en-IN",{day:"numeric",month:"short"})||b.due),accounts.find(a=>a.id===b.accountId)?.name,b.autopay?"Autopay":"",b.subcategory,(!billPaidThisMonth(b,now)&&billDueThisMonth(b,now)&&Math.ceil((billDueThisMonth(b,now)!.getTime()-now.getTime())/86400000)<=(prefs.reminderDays??2))?"Due soon":""].filter(Boolean).join(" · ")}</small></div>
    <b>{rupees(Math.round(b.amount*100))}</b><button onClick={()=>setItems(old=>old.map(x=>x.id===b.id?{...x,paid:!billPaidThisMonth(x,now),paidMonth:!billPaidThisMonth(x,now)?billMonth(now):undefined}:x))}>{b.paid?"Paid ✓":"Mark paid"}</button>
   </div>)}
  </section><aside className="dashboard-panel"><h2>By subcategory</h2>{breakdown.map(([n,v])=><p key={n}>{n} · {rupees(Math.round(v))}</p>)}</aside></div>
 </section>;
}
