import { createContext, useContext } from "react";
import type { SpendingEvent } from "../models/event";

export type EventStore = {
  events: SpendingEvent[];
  ready: boolean;
  error: string;
  addEvent: (name: string, icon: string) => Promise<void>;
  setEventStatus: (id: string, status: SpendingEvent["status"]) => Promise<void>;
};

export const EventsContext = createContext<EventStore | null>(null);

export function useSpendingEvents() {
  const value = useContext(EventsContext);
  if (!value) throw new Error("useSpendingEvents must be used inside EventsProvider");
  return value;
}
