import { useMemo, useState, type FormEvent } from "react";
import { Plus, CalendarHeart } from "lucide-react";
import { AppSelect } from "../../shared/ui/AppSelect";
import { useSpendingEvents } from "../../shared/finance/useSpendingEvents";
import { useFinance } from "../../shared/finance/FinanceProvider";
import { eventSpendingTotals } from "../../shared/finance/events";
import { eventIcons, type SpendingEvent } from "../../shared/models/event";
import { rupees } from "../../shared/formatMoney";
import "./events.css";

export function EventsSection() {
  const { events, ready, error: syncError, addEvent, setEventStatus } = useSpendingEvents();
  const { transactions } = useFinance();
  const totals = useMemo(() => eventSpendingTotals(transactions), [transactions]);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState(eventIcons[0].icon);
  const [adding, setAdding] = useState(false);
  const [updating, setUpdating] = useState<string[]>([]);
  const [error, setError] = useState("");

  async function create(event: FormEvent) {
    event.preventDefault();
    if (!name.trim() || adding || !ready) return;
    setAdding(true); setError("");
    try { await addEvent(name, icon); setName(""); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not add event."); }
    finally { setAdding(false); }
  }

  async function toggle(event: SpendingEvent) {
    setUpdating(current => [...current, event.id]); setError("");
    try { await setEventStatus(event.id, event.status === "open" ? "closed" : "open"); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update event."); }
    finally { setUpdating(current => current.filter(id => id !== event.id)); }
  }

  return <section className="settings-events" aria-labelledby="events-heading">
    <header className="events-heading"><div><h2 id="events-heading"><CalendarHeart size={22} /> Events</h2><p>Group spending for an occasion or goal, across any category.</p></div><span>{events.filter(event => event.status === "open").length} open</span></header>
    <form className="event-add-form" onSubmit={event => void create(event)}>
      <div className="event-icon-picker"><AppSelect aria-label="New event icon" value={icon} disabled={!ready || adding} onChange={event => setIcon(event.target.value)}>{eventIcons.map(item => <option key={item.icon} value={item.icon}>{item.icon} {item.label}</option>)}</AppSelect></div>
      <input aria-label="New event name" maxLength={100} required value={name} disabled={!ready || adding} onChange={event => setName(event.target.value)} placeholder="Event name, e.g. Goa Trip" />
      {(name || icon !== eventIcons[0].icon) && <button type="button" disabled={adding} onClick={() => { setName(""); setIcon(eventIcons[0].icon); setError(""); }}>Cancel</button>}
      <button className="primary-button" type="submit" disabled={!ready || adding || !name.trim()}><Plus size={16} /> {adding ? "Adding…" : "Add event"}</button>
    </form>
    {(error || syncError) && <p role="alert" className="error">{error || syncError}</p>}
    {!ready && !syncError && <p role="status" className="events-empty">Loading events…</p>}
    {ready && !events.length && <div className="events-empty"><strong>Make room for the big moments.</strong><p>Add an event, then allocate all or part of an expense to it in Quick Add.</p></div>}
    <div className="event-list">{events.map(event => <article className="event-item" key={event.id}>
      <span className="event-item-icon" aria-hidden="true">{event.icon}</span>
      <div className="event-item-name"><strong>{event.name}</strong><small>{event.status === "open" ? "Available in Quick Add" : "Closed · history preserved"}</small></div>
      <div className="event-item-total"><strong>{rupees(totals[event.id] ?? 0)}</strong><small>Total spent</small></div>
      <button type="button" className={"event-status " + event.status} aria-pressed={event.status === "open"}
        aria-label={`${event.status === "open" ? "Close" : "Reopen"} ${event.name} event`}
        title={event.status === "open" ? "Close event" : "Reopen event"} disabled={!ready || updating.includes(event.id)} onClick={() => void toggle(event)}>{event.status === "open" ? "Open" : "Closed"}</button>
    </article>)}</div>
    <p className="events-footnote">Closing an event hides it from new transactions. Its spending history stays here.</p>
  </section>;
}
