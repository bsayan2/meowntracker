import { useEffect, useMemo, useState, type ReactNode } from "react";
import { createCloudEvent, setCloudEventStatus, subscribeEvents } from "../firebase/events";
import type { SpendingEvent } from "../models/event";
import { EventsContext, type EventStore } from "./useSpendingEvents";

export function EventsProvider({ uid, children }: { uid: string; children: ReactNode }) {
  const [events, setEvents] = useState<SpendingEvent[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => subscribeEvents(uid, next => {
    setEvents(next); setReady(true); setError("");
  }, cause => {
    setReady(false); setError(`Events could not sync: ${cause.message}`);
  }), [uid]);
  const value = useMemo<EventStore>(() => ({
    events, ready, error,
    addEvent: (name, icon) => createCloudEvent(uid, name, icon),
    setEventStatus: (id, status) => setCloudEventStatus(uid, id, status),
  }), [events, ready, error, uid]);
  return <EventsContext.Provider value={value}>{children}</EventsContext.Provider>;
}
