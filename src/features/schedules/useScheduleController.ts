import { useState } from "react";
import { createSchedule, deleteSchedule, setScheduleActive, updateSchedule } from "./api";
import type { Schedule } from "../../shared/models/schedule";

export function useScheduleController(uid: string, onSync: () => Promise<void>) {
  const [error, setError] = useState("");

  async function create(input: Omit<Schedule, "id" | "lastProcessedDate">): Promise<boolean> {
    setError("");
    try {
      await createSchedule(uid, input);
      void onSync();
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save schedule.");
      return false;
    }
  }

  async function update(id: string, input: Omit<Schedule, "id" | "lastProcessedDate">): Promise<boolean> {
    setError("");
    try { await updateSchedule(uid, id, input); void onSync(); return true; }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update schedule."); return false; }
  }

  async function setActive(id: string, active: boolean): Promise<void> {
    try { await setScheduleActive(uid, id, active); if (active) void onSync(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update schedule."); }
  }

  async function remove(id: string): Promise<void> {
    if (!window.confirm("Delete this schedule? Recorded transactions will remain.")) return;
    try { await deleteSchedule(uid, id); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not delete schedule."); }
  }

  return { error, create, update, setActive, remove };
}
