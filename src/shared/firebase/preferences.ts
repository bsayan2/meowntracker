import { onSnapshot, runTransaction, setDoc, type Unsubscribe } from "firebase/firestore";
import { db } from "./firebase";
import { userPreferences as prefsRef } from "./queries";
import { initialPrefs, type Preferences } from "../models/preferences";
import { loadPrefs } from "./localPreferences";

export async function migrateLocalPreferences(uid: string): Promise<void> {
  const key = `meown-prefs-${uid}`;
  const local = localStorage.getItem(key);
  if (!local) return;
  const prefs = loadPrefs(uid);
  await runTransaction(db, async tx => {
    const current = await tx.get(prefsRef(uid));
    if (!current.exists()) tx.set(prefsRef(uid), prefs);
  });
  localStorage.removeItem(key);
}

export function subscribePreferences(uid: string, onChange: (prefs: Preferences) => void, onError: (error: Error) => void): Unsubscribe {
  return onSnapshot(prefsRef(uid), { includeMetadataChanges: true }, snapshot => {
    if (snapshot.metadata.fromCache) return;
    onChange({ ...initialPrefs, ...(snapshot.data() ?? {}) } as Preferences);
  }, onError);
}

export async function saveCloudPreferences(uid: string, prefs: Preferences): Promise<void> {
  await setDoc(prefsRef(uid), JSON.parse(JSON.stringify(prefs)));
}
