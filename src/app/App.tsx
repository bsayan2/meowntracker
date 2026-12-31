import { useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import { ArrowLeft, BarChart3, Calendar, Home, Landmark, Plus, ReceiptText, Settings as Gear } from "lucide-react";
import { AppHeader } from "./AppHeader";
import type { MainView } from "./navigation";
import { FinanceProvider, useFinance } from "../shared/finance/FinanceProvider";
import { EventsProvider } from "../shared/finance/EventsProvider";
import type { Transaction } from "../shared/models/finance";
import { useAppController, type View } from "./useAppController";
import { AccountsScreen } from "../features/accounts/AccountsScreen";
import { AnalyticsScreen } from "../features/analytics/AnalyticsScreen";
import type { AnalyticsDestination } from "../features/analytics/analyticsDestination";
import { HomeScreen } from "../features/home/HomeScreen";
import { ScheduledScreen } from "../features/schedules/ScheduledScreen";
import { Settings } from "../features/settings/SettingsScreen";
import { TransactionScreen } from "../features/transactions/TransactionScreen";
import { TransactionDetailScreen } from "../features/transactions/TransactionDetailScreen";
import { TransactionsScreen } from "../features/transactions/TransactionsScreen";
import "../styles/responsive.css";
import "../styles/app-shell.css";
import "../styles/design-system.css";
import "../features/analytics/analytics.css";
import "../styles/mobile.css";

const navItems = [
  ["home", "Home", Home],
  ["transactions", "Transactions", ReceiptText],
  ["accounts", "Accounts", Landmark],
  ["analytics", "Analytics", BarChart3],
  ["scheduled", "Scheduled", Calendar],
  ["settings", "Settings", Gear],
] as const;

function HomeRoute(props: Omit<ComponentProps<typeof HomeScreen>, "onSelectTransaction">) {
  const { accounts } = useFinance();
  const [selected, setSelected] = useState<Transaction | null>(null);
  const returnScroll = useRef(0);
  return <>
    <div hidden={!!selected}><HomeScreen {...props} onSelectTransaction={transaction => { returnScroll.current = window.scrollY; setSelected(transaction); window.scrollTo(0, 0); }} /></div>
    {selected && <TransactionDetailScreen prefs={props.prefs} transaction={selected} accounts={accounts} onBack={() => { setSelected(null); requestAnimationFrame(() => window.scrollTo(0, returnScroll.current)); }} />}
  </>;
}

function AnalyticsRoute({ prefs, destination, onBack, active }: { prefs: ComponentProps<typeof AnalyticsScreen>["prefs"]; destination?: AnalyticsDestination; onBack: () => void; active: boolean }) {
  const { accounts, transactions } = useFinance();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = transactions.find(t => t.id === selectedId);
  const returnScroll = useRef(0);
  return <>
    <div hidden={!!selected}>{destination && <button type="button" className="analytics-caller-back" onClick={onBack}><ArrowLeft size={16} />Back to Home</button>}<AnalyticsScreen prefs={prefs} active={active && !selected} initialDestination={destination} onSelectTransaction={t => { returnScroll.current = window.scrollY; setSelectedId(t.id); window.scrollTo(0, 0); }} /></div>
    {selected && <TransactionDetailScreen prefs={prefs} transaction={selected} accounts={accounts} onBack={() => { setSelectedId(null); requestAnimationFrame(() => window.scrollTo(0, returnScroll.current)); }} />}
  </>;
}

function App() {
  const app = useAppController();
  const scrollPositions = useRef<Partial<Record<View, number>>>({});
  const scrollUser = useRef<string | undefined>(undefined);
  const [historyKey, setHistoryKey] = useState(0);
  const [analyticsEntry, setAnalyticsEntry] = useState<{ key: number; destination?: AnalyticsDestination }>({ key: 0 });
  const { user, workspaceId, loading, error, view, setView, selectTab, navigation, goBack, previousView, prefs, prefsReady, savePrefs,
    schedules, syncStatus, syncing, lastSyncedAt, syncError, syncNow, space, setSpace, initialCategory, initialType,
    quickAdd, startTransfer, signIn } = app;

  useLayoutEffect(() => {
    if (scrollUser.current !== user?.uid) { scrollPositions.current = {}; scrollUser.current = user?.uid; }
    window.scrollTo({ top: scrollPositions.current[view] ?? 0, behavior: "instant" });
    const remember = () => { scrollPositions.current[view] = window.scrollY; };
    window.addEventListener("scroll", remember, { passive: true });
    return () => window.removeEventListener("scroll", remember);
  }, [view, user?.uid]);

  function openTab(next: MainView) {
    if (next === "analytics" && analyticsEntry.destination) setAnalyticsEntry(previous => ({ key: previous.key + 1 }));
    if (next === view) { scrollPositions.current[next] = 0; window.scrollTo({ top: 0, behavior: "instant" }); }
    selectTab(next);
  }
  function addTransaction(category?: string) { scrollPositions.current["transaction-add"] = 0; quickAdd(category); }
  function transfer() { scrollPositions.current["transaction-add"] = 0; startTransfer(); }

  function openAnalytics(destination?: AnalyticsDestination) {
    scrollPositions.current.analytics = 0;
    setAnalyticsEntry(previous => ({ key: previous.key + 1, destination }));
    setView("analytics");
  }

  if (loading) return <main className="auth-shell"><section className="auth-panel"><p>Checking authentication…</p></section></main>;
  if (!user) return <main className="auth-shell"><section className="auth-panel">
    <img className="auth-logo" src="/assets/meowntracker-icon.svg" alt="MeownTracker" />
    <span className="eyebrow">MEOWNTRACKER</span><h1>Money, made clearer.</h1>
    <p className="muted">A personal and household finance tracker for the things that matter.</p>
    <button className="google-button" onClick={() => void signIn()}>Continue with Google</button>
    {error && <p className="error">{error}</p>}
  </section></main>;
  if (!workspaceId) return <main className="auth-shell"><section className="auth-panel"><p className="error">{error || "Preparing your workspace…"}</p></section></main>;
  if (!prefsReady) return <main className="auth-shell"><section className="auth-panel"><p>{error || "Loading preferences…"}</p></section></main>;
  const activeUser = user;
  const activeWorkspaceId = workspaceId;

  function screen(target: View) {
    switch (target) {
      case "home": return <HomeRoute schedules={schedules} prefs={prefs} space={space} onSpace={setSpace}
        onToggleIncome={() => savePrefs({ ...prefs, hideHomeIncome: !prefs.hideHomeIncome })}
        onPrivacy={() => savePrefs({ ...prefs, privacy: !prefs.privacy })} onAdd={addTransaction}
        onHistory={() => { setHistoryKey(k=>k+1); openTab("transactions"); }} onSettings={() => setView("settings")}
        onScheduled={() => openTab("scheduled")} onAnalytics={openAnalytics} />;
      case "transactions": return <TransactionsScreen key={historyKey} prefs={prefs} space={space} onSpace={setSpace}
        onAdd={() => addTransaction()} onBack={goBack} />;
      case "transaction-add": return <TransactionScreen initialType={initialType} prefs={prefs}
        initialCategory={initialCategory} initialSpace={prefs.defaultSpace} onDone={goBack} />;
      case "accounts": return <AccountsScreen onTransfer={transfer} />;
      case "analytics": return <AnalyticsRoute key={`${user?.uid}-${analyticsEntry.key}`} prefs={prefs} destination={analyticsEntry.destination} onBack={goBack} active={view === "analytics"} />;
      case "settings": return <Settings prefs={prefs} save={savePrefs} userId={activeUser.uid}
        workspaceId={activeWorkspaceId} schedules={schedules} />;
      case "scheduled": return <ScheduledScreen uid={activeUser.uid} items={schedules} prefs={prefs} onSync={syncNow} />;
    }
  }

  const title: Record<View, string> = {
    home: "Home", transactions: "Transactions", "transaction-add": "Add transaction",
    accounts: "Accounts & Payment Modes", analytics: "Analytics & Event Summaries", settings: "Settings",
    scheduled: "Scheduled",
  };
  const backLabel = `Back to ${previousView === "accounts" ? "Accounts" : previousView === "analytics" ? "Analytics" : previousView === "transactions" ? "Activity" : title[previousView]}`;

  return <FinanceProvider uid={user.uid}>
    <EventsProvider key={user.uid} uid={user.uid}>
    <main key={user.uid} className={`app-shell view-${view}`}>
      <aside className="sidebar">
        <div className="wordmark" aria-label="MeownTracker"><i /><span>meown<b>tracker</b></span></div>
        <nav aria-label="Main navigation">{navItems.map(([value, label, Icon]) => <button aria-current={view === value ? "page" : undefined} className={view === value ? "nav-active" : ""} key={value} onClick={() => value === "settings" ? setView(value) : openTab(value)}>
          <Icon size={18} strokeWidth={2} aria-hidden="true" /><span className="desktop-label">{label}</span><span className="mobile-label">{value === "transactions" ? "Activity" : label}</span>
        </button>)}
          <button className="nav-add" onClick={() => addTransaction()}><Plus size={18} strokeWidth={2.5} aria-hidden="true" /><span>Add transaction</span></button>
        </nav>
      </aside>
      <section className="app-content">
        <AppHeader key={user.uid} user={user} space={space} privacy={prefs.privacy} syncing={syncing} syncError={syncError} lastSyncedAt={lastSyncedAt}
          onSync={syncNow} onSettings={() => setView("settings")} onPrivacy={() => savePrefs({ ...prefs, privacy: !prefs.privacy })} />
        {syncStatus && <p role="status">{syncStatus}</p>}
        <div className="page-title">{view === "settings" && <button className="mobile-page-back" aria-label={backLabel} onClick={goBack}>←</button>}<h1><span className="desktop-page-title">{title[view]}</span><span className="mobile-page-title">{view === "accounts" ? "Accounts" : view === "analytics" ? "Analytics" : view === "transactions" ? "Activity" : title[view]}</span></h1></div>
        {(["home", "transactions", "accounts", "analytics", "scheduled", "settings"] as View[]).map(target => <div className="app-view" data-view={target} key={target} hidden={view !== target}>{screen(target)}</div>)}
        {(view === "transaction-add" || navigation.history.includes("transaction-add")) && <div className="app-view" hidden={view !== "transaction-add"}>{screen("transaction-add")}</div>}
      </section>
    </main>
    </EventsProvider>
  </FinanceProvider>;
}

export default App;
