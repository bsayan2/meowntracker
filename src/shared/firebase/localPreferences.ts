import { initialPrefs, type Preferences } from "../models/preferences";

export function loadPrefs(uid: string): Preferences {
  try { return { ...initialPrefs, ...JSON.parse(localStorage.getItem(`meown-prefs-${uid}`) || "{}") }; }
  catch { return initialPrefs; }
}
