import { NumericInput } from "../../shared/ui/NumericInput";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import { useSpendingEvents } from "../../shared/finance/useSpendingEvents";
import { rupees } from "../../shared/formatMoney";
import { useId } from "react";

type Props = {
  eventId: string;
  amount: string;
  transactionAmountMinor: number;
  previousEventId?: string;
  onEvent: (id: string) => void;
  onAmount: (value: string) => void;
};

export function EventAllocation({ eventId, amount, transactionAmountMinor, previousEventId, onEvent, onAmount }: Props) {
  const helpId = useId();
  const { events, ready, error } = useSpendingEvents();
  const selectable = events.filter(event => event.status === "open" || event.id === previousEventId);
  return <fieldset className="transaction-event-allocation transaction-payment-modes">
    <legend>Event <span>(optional)</span></legend>
    <ToggleButtonGroup exclusive value={eventId} aria-label="Event allocation" disabled={!ready}
      onChange={(_, next: string | null) => { if (next !== null) onEvent(next); }}>
      <ToggleButton type="button" value="">None</ToggleButton>
      {selectable.map(event => <ToggleButton type="button" value={event.id} key={event.id}
        disabled={event.status === "closed" && eventId !== event.id}><span aria-hidden="true">{event.icon}</span> {event.name}{event.status === "closed" ? " (closed)" : ""}</ToggleButton>)}
    </ToggleButtonGroup>
    {error && <p className="detail-mode-warning" role="alert">{error}</p>}
    {!ready && !error && <p className="event-allocation-hint" role="status">Loading events…</p>}
    {ready && !events.some(event => event.status === "open") && !eventId && <p className="event-allocation-hint">Add an open event in Settings → Categories & Events to allocate spending.</p>}
    {eventId && <div className="event-allocation-amount"><label>Amount for event (₹)
      <NumericInput aria-label="Amount for event (₹)" inputMode="decimal" min="0.01" step="0.01"
        max={transactionAmountMinor > 0 ? transactionAmountMinor / 100 : undefined} value={amount}
        onChange={event => onAmount(event.target.value)} placeholder="Full transaction amount" aria-describedby={helpId} />
    </label><small id={helpId}>Leave blank for the full amount{transactionAmountMinor > 0 ? ` (${rupees(transactionAmountMinor)})` : ""}, or enter a partial amount.</small></div>}
  </fieldset>;
}
