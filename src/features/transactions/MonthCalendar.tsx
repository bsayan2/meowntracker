import { useRef, useState } from "react";
import { addMonths, format, getDaysInMonth, isSameDay, startOfMonth } from "date-fns";
import { CalendarDays, ChevronLeft, ChevronRight, List, X } from "lucide-react";
import type { Transaction } from "../../shared/models/finance";
import { localDay } from "../../shared/finance/monthEntries";
import { rupees } from "../../shared/formatMoney";
import "./month.css";

type Navigation = {
  month: Date;
  change: (date: Date) => void;
  calendar: boolean;
  toggle: (value: boolean) => void;
};

export function MonthControls({month, change, calendar, toggle}: Navigation) {
  const picker = useRef<HTMLDialogElement>(null);
  const [year, setYear] = useState(month.getFullYear());
  function choose(date: Date) {
    change(startOfMonth(date));
    picker.current?.close();
  }
  return <div className="month-controls">
    <div className="month-step">
      <button aria-label="Previous month" onClick={()=>choose(addMonths(month,-1))}><ChevronLeft/></button>
      <button aria-haspopup="dialog" onClick={()=>{setYear(month.getFullYear()); picker.current?.showModal()}}>{format(month,"MMMM yyyy")} ▾</button>
      <button aria-label="Next month" onClick={()=>choose(addMonths(month,1))}><ChevronRight/></button>
    </div>
    <button onClick={()=>choose(new Date())}>This month</button>
    <div className="month-step">
      <button aria-pressed={!calendar} onClick={()=>toggle(false)}><List/>List</button>
      <button aria-pressed={calendar} onClick={()=>toggle(true)}><CalendarDays/>Calendar</button>
    </div>
    <dialog ref={picker} className="month-modal" aria-label="Choose month">
      <div className="month-heading"><strong>Choose month</strong><button aria-label="Close" onClick={()=>picker.current?.close()}><X/></button></div>
      <div className="month-heading">
        <button aria-label="Previous year" onClick={()=>setYear(year-1)}><ChevronLeft/></button>
        <strong>{year}</strong>
        <button aria-label="Next year" onClick={()=>setYear(year+1)}><ChevronRight/></button>
      </div>
      <div className="month-options">{Array.from({length:12},(_,i)=>{
        const date = new Date(year,i,1);
        return <button key={i} aria-pressed={isSameDay(date,month)} onClick={()=>choose(date)}>{format(date,"MMM")}</button>
      })}</div>
    </dialog>
  </div>
}

function compact(value: number) {
  return new Intl.NumberFormat("en-IN",{notation:"compact",maximumFractionDigits:1}).format(value/100);
}

export function MonthCalendar({month,days,select,day,setDay}:{
  month: Date;
  day: Date|null;
  setDay: (day:Date|null)=>void;
  days: Record<string,Transaction[]>;
  select: (entry:Transaction)=>void;
}) {

  const count = getDaysInMonth(month);
  const offset = month.getDay();
  const [today] = useState(()=>new Date());
  const entries = day ? days[localDay(day)] ?? [] : [];
  return <section className="month-calendar">
    <div className="month-heading"><strong>Daily totals</strong><small><b className="negative">− Expenses</b>　<b className="positive">+ Income</b></small></div>
    <div className="month-grid">
      {["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=><small key={d}>{d}</small>)}
      {Array.from({length:Math.ceil((count+offset)/7)*7},(_,i)=>{
        const n = i-offset+1;
        if(n<1 || n>count) return <span key={i}/>;
        const date = new Date(month.getFullYear(),month.getMonth(),n);
        const rows = days[localDay(date)] ?? [];
        const total = (type:string)=>rows.reduce((s,t)=>t.type===type?s+t.amountMinor:s,0);
        const expense = total("EXPENSE"), income = total("INCOME");
        return <button key={i} aria-label={format(date,"d MMMM yyyy")+", "+rows.length+" transactions"} onClick={()=>setDay(date)}>
          <span aria-current={isSameDay(date,today)?"date":undefined}>{n}</span>
          {[expense,income].map((value,index)=>value>0 && <b key={index} className={index?"positive":"negative"}>{index?"+":"−"}<span>{rupees(value)}</span><em>{value>=100000?compact(value):rupees(value)}</em></b>)}
          {rows.length>0 && !expense && !income && <small>⇄</small>}
        </button>
      })}
    </div>
    {day && <dialog className="month-modal" aria-label="Daily transactions" ref={element=>{if(element && !element.open)element.showModal()}} onCancel={()=>setDay(null)}>
      <div className="month-heading"><strong>{format(day,"EEEE, d MMM yyyy")}</strong><button aria-label="Close" onClick={()=>setDay(null)}><X/></button></div>
      {!entries.length && <p>No matching transactions on this day.</p>}
      {entries.map(t=><button className="month-row" key={t.id} onClick={()=>select(t)}>
        <span>{t.note || t.category || t.type}<small>{[format(new Date(t.date),"h:mm a"),t.category,t.subcategory].filter(Boolean).join(" · ")}</small></span>
        <b className={t.type==="INCOME"?"positive":t.type==="EXPENSE"?"negative":""}>{t.type==="INCOME"?"+":t.type==="EXPENSE"?"−":""}{rupees(t.amountMinor)}</b>
      </button>)}
    </dialog>}
  </section>
}
