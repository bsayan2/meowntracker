import { NumericInput } from "../../shared/ui/NumericInput";
import { EventsSection } from "./EventsSection";
import { useSpendingEvents } from "../../shared/finance/useSpendingEvents";
import { AppSelect } from "../../shared/ui/AppSelect";
import Switch from "@mui/material/Switch";
import { useState } from "react";
import { ArrowLeft, Plus, X } from "lucide-react";
import { useFinance } from "../../shared/finance/FinanceProvider";
import { categoryImages, type Preferences, type Space } from "../../shared/models/preferences";
import "./settings-layout.css";
import type { Schedule } from "../../shared/models/schedule";

const tabs = ["General & Privacy", "Categories & Events", "Budgets & Alerts", "Data & Backup"];
const icons = Array.from({length:8}, (_, i)=>"/assets/image_"+(i+1)+".png");

function CategoryCard({name, subs, image, income, onChange}: {
  name:string; subs:string[]; image:string; income:boolean; onChange:(subs:string[])=>void
}) {
  const [draft,setDraft]=useState("");
  function add() {
    const next=draft.trim();
    if (!next || subs.some(s=>s.toLowerCase()===next.toLowerCase())) return;
    onChange([...subs,next]); setDraft("");
  }
  return <article className="settings-category-card">
    <header><div><img src={image} alt="" width={40} height={40}/><div><strong>{name}</strong><small>{subs.length} subcategories</small></div></div>
      <span className={income?"income":"expense"}>{income?"Income":"Expense"}</span></header>
    <div className="settings-subchips">{subs.length ? subs.map(s=><span key={s}>{s}<button type="button" aria-label={"Remove "+s} onClick={()=>onChange(subs.filter(v=>v!==s))}><X size={13}/></button></span>) : <small>No subcategories yet</small>}</div>
    <form onSubmit={e=>{e.preventDefault();add()}}><input aria-label={"New subcategory for "+name} placeholder="+ Add subcategory..." value={draft} onChange={e=>setDraft(e.target.value)}/>{draft && <button type="button" onClick={()=>setDraft("")}>Cancel</button>}<button type="submit">Add</button></form>
  </article>;
}

export function Settings({prefs,save,userId,workspaceId,schedules}:{prefs:Preferences;save:(p:Preferences)=>void;userId:string;workspaceId:string;schedules:Schedule[]}) {
  const [tab,setTab]=useState(0);
  const {events,ready:eventsReady,error:eventsError}=useSpendingEvents();
  const {accounts,transactions,resetAll:resetCloudLedger}=useFinance();
  const [kind,setKind]=useState<"Expense"|"Income">("Expense");
  const [creating,setCreating]=useState(false);
  const [name,setName]=useState("");
  const [subs,setSubs]=useState("");
  const [image,setImage]=useState(icons[0]);
  const [error,setError]=useState("");
  const [resetOpen,setResetOpen]=useState(false);
  const [resetText,setResetText]=useState("");
  function cancelCategory() {
    setCreating(false); setName(""); setSubs(""); setImage(icons[0]); setError("");
  }
  async function resetAll() {
    if (resetText !== "RESET") return;
    try {
      await resetCloudLedger();
      localStorage.removeItem("meown-prefs-"+userId);
      localStorage.removeItem("meown-bills-"+workspaceId);
      localStorage.removeItem("meowntracker-finance-v1");
      window.location.reload();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Reset failed."); }
  }
  function create() {
    const n=name.trim();
    if (!n) {setError("Enter a category name.");return}
    if ([...Object.keys(prefs.expenses),...prefs.incomes].some(v=>v.toLowerCase()===n.toLowerCase())) {setError("This category already exists.");return}
    const list=[...new Set(subs.split(",").map(v=>v.trim()).filter(Boolean))];
    save({...prefs, categoryIcons:{...prefs.categoryIcons,[n]:image},
      ...(kind==="Expense"?{expenses:{...prefs.expenses,[n]:list}}:{incomes:[...prefs.incomes,n], incomeSubs:{...prefs.incomeSubs,[n]:list}})});
    setName("");setSubs("");setError("");setCreating(false);
  }
  function download(format:"json"|"csv") {
    if (!eventsReady) { setError(eventsError || "Wait for events to finish syncing before exporting."); return; }
    let data:string;
    if(format==="json") data=JSON.stringify({accounts,transactions,events,preferences:prefs,schedules,legacyBills:JSON.parse(localStorage.getItem("meown-bills-"+workspaceId)||"[]")},null,2);
    else {
      const fields=["date","type","amount","category","subcategory","note","scope","sourceAccountId","destinationAccountId","eventId","eventName","eventAmount"] as const;
      const escape=(v:unknown)=>{let s=String(v??"");if (/^[=+@\-\t\r]/.test(s)) s="'"+s; return '"'+s.replace(/"/g,'""')+'"'};
      data=[fields.join(","),...transactions.map(t=>fields.map(k=>escape(k==="amount"?t.amountMinor/100:k==="eventAmount"?t.eventId?(t.eventAmount??t.amountMinor)/100:"":k==="eventName"?events.find(event=>event.id===t.eventId)?.name||"":t[k])).join(","))].join("\r\n");
    }
    const url=URL.createObjectURL(new Blob([data],{type:format==="json"?"application/json":"text/csv"}));
    const a=document.createElement("a");a.href=url;a.download="meowntracker."+format;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  const income=kind==="Income";
  return <section className="settings settings-page">
    {error && <p role="alert" className="error">{error}</p>}
    <p className="muted">App preferences, spaces, budgets, categories, events, and data backup</p>
    <div className="settings-tabs" role="tablist" aria-label="Settings sections">{tabs.map((t,i)=><button key={t} role="tab" aria-selected={tab===i} onClick={()=>setTab(i)}><span className="settings-tab-desktop">{t}</span><span className="settings-tab-mobile">{["General","Cat & Events","Budgets","Data"][i]}</span></button>)}</div>
    {tab===0&&<div className="settings-list">
      <div><section><strong>Default Space</strong><small>Choose whether new transactions default to Personal or Family</small></section><div className="settings-tabs">{(["personal","family"] as Space[]).map(s=><button key={s} aria-pressed={prefs.defaultSpace===s} onClick={()=>save({...prefs,defaultSpace:s})}>{s==="personal"?"Personal":"Family"}</button>)}</div></div>
      <div><section><strong>Privacy Mode on Home</strong><small>Hide amounts in the Home overview and recent activity</small></section><Switch checked={prefs.privacy} onChange={(_,checked)=>save({...prefs,privacy:checked})} slotProps={{input:{"aria-label":"Privacy mode on Home"}}}/></div>
      <div><section><strong>Currency & Number Format</strong><small>Display amounts using Indian numbering and symbol</small></section><span>INR (₹)</span></div>
      <div><section><strong>Categories & Events</strong><small>Manage categories, subcategories, and spending events</small></section><button onClick={()=>setTab(1)}>Manage ({Object.keys(prefs.expenses).length+prefs.incomes.length})</button></div>
    </div>}
    {tab===1&&<>
      <header className="settings-categories-heading"><h2>Categories</h2><p>Organize everyday expense and income categories and their subcategories.</p></header>
      <div className="settings-toolbar"><div className="settings-tabs">{(["Expense","Income"] as const).map(k=><button key={k} aria-pressed={kind===k} onClick={()=>{setKind(k);setCreating(false);setError("")}}>{k}</button>)}</div>
      <button className="primary-button" onClick={()=>{if(creating) cancelCategory(); else {setCreating(true);setError("")}}}><Plus size={16}/> New category</button></div>
      {creating&&<form className="settings-create" onSubmit={e=>{e.preventDefault();create()}}>
        <header><button type="button" aria-label="Back" onClick={cancelCategory}><ArrowLeft size={20} aria-hidden="true" /></button><strong>Create new category</strong></header>
        <div className="settings-fields"><label>Category name<input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Education"/></label>
        <label>Type<AppSelect aria-label="Category type" value={kind} onChange={e=>setKind(e.target.value as typeof kind)}><option>Expense</option><option>Income</option></AppSelect></label>
        <label>Subcategories (comma-separated)<input value={subs} onChange={e=>setSubs(e.target.value)} placeholder="Books, Courses"/></label></div>
        <div className="settings-icons"><span>Cat icon</span>{icons.map((ic,i)=><button key={ic} type="button" aria-label={"Choose icon "+(i+1)} aria-pressed={image===ic} onClick={()=>setImage(ic)}><img src={ic} alt="" width={36} height={36}/></button>)}</div>
        {error&&<p className="error">{error}</p>}<div className="form-save-actions"><button type="button" onClick={cancelCategory}>Cancel</button><button className="primary-button" type="submit">Save category</button></div>
      </form>}
      <div className="settings-category-grid">{(income?prefs.incomes:Object.keys(prefs.expenses)).map(n=><CategoryCard key={n} name={n}
        image={prefs.categoryIcons?.[n] || categoryImages[n] || (income?icons[7]:icons[0])} income={income}
        subs={income?(prefs.incomeSubs?.[n]||[]):prefs.expenses[n]||[]}
        onChange={list=>save(income?{...prefs,incomeSubs:{...prefs.incomeSubs,[n]:list}}:{...prefs,expenses:{...prefs.expenses,[n]:list}})}/>)}</div>
      <EventsSection />
    </>}
    {tab===2&&<div className="settings-list"><div><section><strong>Monthly Spending Target</strong><small>Used to calculate remaining budget on Home</small></section><NumericInput aria-label="Monthly budget" min="0" value={prefs.budget||""} onChange={e=>save({...prefs,budget:Math.max(0,Number(e.target.value))})}/></div>
      <div><section><strong>Cycle Start Day</strong><small>Day of month when the spending cycle begins</small></section><NumericInput integer min="1" max="28" aria-label="Cycle start day" value={prefs.cycleStartDay??1} onChange={e=>save({...prefs,cycleStartDay:Math.min(28,Math.max(1,Number(e.target.value)||1))})}/></div><div><section><strong>Scheduled Bill Reminders</strong><small>Days before a bill is due to highlight it</small></section><NumericInput integer min="0" max="30" aria-label="Reminder days" value={prefs.reminderDays??2} onChange={e=>save({...prefs,reminderDays:Math.min(30,Math.max(0,Number(e.target.value)||0))})}/></div><div><section><strong>Budget alerts</strong><small>Show budget alerts when enabled</small></section><Switch checked={prefs.alerts} onChange={(_,checked)=>save({...prefs,alerts:checked})} slotProps={{input:{"aria-label":"Budget alerts"}}}/></div></div>}
    {tab===3&&<><div className="settings-list"><div><section><strong>Export Ledger</strong><small>Download transactions, accounts, events, scheduled bills and settings</small></section><div><button onClick={()=>download("csv")}>CSV</button><button onClick={()=>download("json")}>JSON Backup</button></div></div><div><section><strong>Cloud data sync</strong><small>Accounts, transactions, events, schedules, and preferences sync to this Google account</small></section><span>Google account</span></div><div><section><strong>Reset all app data</strong><small>Delete cloud accounts, transactions, events, schedules, and preferences for this Google account.</small></section><button className="settings-reset-trigger" onClick={()=>setResetOpen(true)}>Reset data</button></div></div>{resetOpen&&<section className="settings-reset-panel"><h2>Reset all app data?</h2><p>Take a JSON Backup first if you want a copy. You can continue without one. Reset permanently clears this app’s data across devices.</p><button type="button" onClick={()=>download("json")}>Download JSON Backup</button><label>Type RESET to continue<input value={resetText} onChange={event=>setResetText(event.target.value)} autoComplete="off"/></label><div><button type="button" onClick={()=>{setResetOpen(false);setResetText("")}}>Cancel</button><button type="button" className="settings-reset-confirm" disabled={resetText!=="RESET"} onClick={resetAll}>Reset everything</button></div></section>}</>}
  </section>;
}
