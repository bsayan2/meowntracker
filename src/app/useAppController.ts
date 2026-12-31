import { useEffect, useReducer, useRef, useState } from "react";
import type { User } from "firebase/auth";
import { ensureMainWorkspace } from "../shared/firebase/workspace";
import { migrateLocalBills, subscribeSchedules } from "../features/schedules/api";
import { syncDueSchedules } from "../features/schedules/scheduleProcessor";
import { migrateLocalPreferences, saveCloudPreferences, subscribePreferences } from "../shared/firebase/preferences";
import { loadPrefs } from "../shared/firebase/localPreferences";
import type { Schedule } from "../shared/models/schedule";
import type { Preferences, Space } from "../shared/models/preferences";
import type { TxType } from "../shared/models/finance";

import { initialNavigation, navigationReducer, type MainView, type View } from "./navigation";
export type { View } from "./navigation";

export function useAppController(user: User) {
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [navigation, dispatchNavigation] = useReducer(navigationReducer, initialNavigation);
  const { view } = navigation;
  const previousView = navigation.history.at(-1) ?? "home";
  const setView = (next: View) => dispatchNavigation({ type: "open", view: next });
  const selectTab = (next: MainView) => dispatchNavigation({ type: "tab", view: next });
  const goBack = () => dispatchNavigation({ type: "back" });
  const [prefs, setPrefs] = useState(() => loadPrefs(user.uid));
  const [prefsReady, setPrefsReady] = useState(false);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [syncStatus, setSyncStatus] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [syncError, setSyncError] = useState(false);
  const syncLock = useRef(false);
  const [space, setSpace] = useState<Space>("personal");
  const [initialCategory, setInitialCategory] = useState("");
  const [initialType, setInitialType] = useState<TxType>("EXPENSE");

  function savePrefs(next: Preferences) {
    if (!user) return;
    setPrefs(next);
    void saveCloudPreferences(user.uid, next).catch(cause => setError(`Preferences could not be saved: ${cause instanceof Error ? cause.message : "Please try again."}`));
  }

  function quickAdd(category = "") {
    setInitialType("EXPENSE");
    setInitialCategory(category);
    setView("transaction-add");
  }

  function startTransfer() {
    setInitialType("TRANSFER");
    setInitialCategory("");
    setView("transaction-add");
  }

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => active ? ensureMainWorkspace(user) : null).then(id => {
      if (active) setWorkspaceId(id);
    }).catch(() => { if (active) setError("Workspace setup failed. Please refresh."); });
    return () => { active = false; };
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const unsubscribe = subscribeSchedules(user.uid, setSchedules, cause => setSyncStatus(`Schedule sync failed: ${cause.message}`));
    return () => { unsubscribe(); setSchedules([]); };
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    let unsubscribe = () => {};
    void migrateLocalPreferences(user.uid).then(() => {
      if (active) unsubscribe = subscribePreferences(user.uid, next => { setPrefs(next); setSpace(next.defaultSpace); setPrefsReady(true); }, cause => setError(`Preferences sync failed: ${cause.message}`));
    }).catch(cause => setError(`Preferences migration failed: ${cause instanceof Error ? cause.message : "Please try again."}`));
    return () => { active = false; unsubscribe(); };
  }, [user]);

  useEffect(() => {
    if (!user || !workspaceId) return;
    void migrateLocalBills(user.uid, workspaceId).catch(cause => setSyncStatus(`Old bills could not be copied: ${cause instanceof Error ? cause.message : "Please try again."}`));
  }, [user, workspaceId]);

  async function syncNow() {
    if (!user || syncLock.current) return;
    syncLock.current = true;
    setSyncing(true);
    setSyncStatus("Checking due schedules…");
    try {
      const result = await syncDueSchedules(user.uid);
      setSyncError(result.failures.length > 0);
      if (!result.failures.length) setLastSyncedAt(new Date());
      setSyncStatus(`${result.processed} scheduled ${result.processed === 1 ? "transaction" : "transactions"} recorded.${result.failures.length ? ` ${result.failures.join(" ")}` : ""}${result.moreDue ? " More schedules need attention." : ""}`);
    } catch (cause) { setSyncError(true); setSyncStatus(`Sync failed: ${cause instanceof Error ? cause.message : "Please try again."}`); }
    finally { syncLock.current = false; setSyncing(false); }
  }

  useEffect(() => {
    if (!user || !workspaceId) return;
    const run = async () => {
      if (syncLock.current) return;
      syncLock.current = true;
      try {
        const result = await syncDueSchedules(user.uid);
        setSyncError(result.failures.length > 0);
        if (!result.failures.length) setLastSyncedAt(new Date());
        if (result.processed || result.failures.length) setSyncStatus(`${result.processed} scheduled transactions recorded. ${result.failures.join(" ")}`);
      } catch (cause) { setSyncError(true); setSyncStatus(`Schedule sync failed: ${cause instanceof Error ? cause.message : "Please try again."}`); }
      finally { syncLock.current = false; }
    };
    void run();
    const onFocus = () => { void run(); };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [user, workspaceId]);

  return { user, workspaceId, error, view, setView, selectTab, navigation, goBack, previousView, prefs, prefsReady, savePrefs,
    schedules, syncStatus, syncing, lastSyncedAt, syncError, syncNow, space, setSpace, initialCategory, initialType,
    quickAdd, startTransfer };
}
