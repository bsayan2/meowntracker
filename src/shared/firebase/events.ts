import { onSnapshot, runTransaction, setDoc, type Unsubscribe } from "firebase/firestore";
import { db } from "./firebase";
import { newUserEvent, userEvent, userEventCollection } from "./queries";
import type { SpendingEvent } from "../models/event";

export function subscribeEvents(uid: string, onChange: (events: SpendingEvent[]) => void, onError: (error: Error) => void): Unsubscribe {
  return onSnapshot(userEventCollection(uid), { includeMetadataChanges: true }, snapshot => {
    if (snapshot.metadata.fromCache) return;
    onChange(snapshot.docs.map(item => ({ ...item.data(), id: item.id }) as SpendingEvent)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.name.localeCompare(b.name)));
  }, onError);
}

export async function createCloudEvent(uid: string, name: string, icon: string): Promise<void> {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 100) throw new Error("Enter an event name of 1–100 characters.");
  if (!icon.trim() || icon.length > 32) throw new Error("Choose an event icon.");
  await setDoc(newUserEvent(uid), { name: trimmed, icon, status: "open", createdAt: new Date().toISOString() });
}

export async function setCloudEventStatus(uid: string, id: string, status: SpendingEvent["status"]): Promise<void> {
  if (status !== "open" && status !== "closed") throw new Error("Choose Open or Closed.");
  const ref = userEvent(uid, id);
  await runTransaction(db, async tx => {
    if (!(await tx.get(ref)).exists()) throw new Error("This event no longer exists.");
    tx.update(ref, { status });
  });
}
