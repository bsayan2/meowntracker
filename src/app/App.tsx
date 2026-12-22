import { useState, type ComponentProps } from "react";
import type { User } from "firebase/auth";
import { BarChart3, Calendar, Home, Landmark, Plus, ReceiptText, Settings as Gear, UserRound } from "lucide-react";
import { signOutUser } from "../shared/firebase/auth";
import { FinanceProvider, useFinance } from "../shared/finance/FinanceProvider";
import type { Transaction } from "../shared/models/finance";
import { useAppController, type View } from "./useAppController";
import { AccountsScreen } from "../features/accounts/AccountsScreen";
import { AnalyticsScreen } from "../features/analytics/AnalyticsScreen";
import { HomeScreen } from "../features/home/HomeScreen";
import { ScheduledScreen } from "../features/schedules/ScheduledScreen";
import { Settings } from "../features/settings/SettingsScreen";
import { TransactionScreen } from "../features/transactions/TransactionScreen";
import { TransactionDetailScreen } from "../features/transactions/TransactionDetailScreen";
import { TransactionsScreen } from "../features/transactions/TransactionsScreen";
import "../styles/responsive.css";

const navItems = [
  ["home", "Home", Home],
  ["transactions", "Transactions", ReceiptText],
  ["accounts", "Accounts", Landmark],
  ["analytics", "Analytics", BarChart3],
  ["scheduled", "Scheduled", Calendar],
  ["settings", "Settings", Gear],
] as const;

function UserAvatar({ user }: { user: User }) {
  const [failed, setFailed] = useState(false);
  return user.photoURL && !failed
    ? <img src={user.photoURL} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
    : <span className="user-avatar" aria-label={user.displayName || "Signed-in user"}><UserRound size={20} /></span>;
}

function HomeRoute(props: Omit<ComponentProps<typeof HomeScreen>, "onSelectTransaction">) {
  const { accounts } = useFinance();
  const [selected, setSelected] = useState<Transaction | null>(null);
  return selected
    ? <TransactionDetailScreen prefs={props.prefs} transaction={selected} accounts={accounts} onBack={() => setSelected(null)} />
    : <HomeScreen {...props} onSelectTransaction={setSelected} />;
}

function App() {
  const app = useAppController();
  const { user, workspaceId, loading, error, view, setView, prefs, prefsReady, savePrefs,
    schedules, syncStatus, syncing, syncNow, space, setSpace, initialCategory, initialType,
    quickAdd, startTransfer, signIn } = app;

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

  function screen() {
    switch (view) {
      case "home": return <HomeRoute schedules={schedules} prefs={prefs} space={space} onSpace={setSpace}
        onPrivacy={() => savePrefs({ ...prefs, privacy: !prefs.privacy })} onAdd={quickAdd}
        onHistory={() => setView("transactions")} onSettings={() => setView("settings")} />;
      case "transactions": return <TransactionsScreen prefs={prefs} space={space} onSpace={setSpace}
        onAdd={() => setView("transaction-add")} onBack={() => setView("home")} />;
      case "transaction-add": return <TransactionScreen initialType={initialType} prefs={prefs}
        initialCategory={initialCategory} initialSpace={prefs.defaultSpace} onDone={() => setView("transactions")} />;
      case "accounts": return <AccountsScreen onTransfer={startTransfer} />;
      case "analytics": return <AnalyticsScreen />;
      case "settings": return <Settings prefs={prefs} save={savePrefs} userId={activeUser.uid}
        workspaceId={activeWorkspaceId} schedules={schedules} />;
      case "scheduled": return <ScheduledScreen uid={activeUser.uid} items={schedules} prefs={prefs} onSync={syncNow} />;
    }
  }

  const title: Record<View, string> = {
    home: "Home", transactions: "Transactions", "transaction-add": "Add transaction",
    accounts: "Accounts & payment modes", analytics: "Analytics", settings: "Settings",
    scheduled: "Scheduled payments",
  };

  return <FinanceProvider uid={user.uid}>
    <main className={`app-shell view-${view}`}>
      <aside className="sidebar">
        <div className="wordmark"><img src="/assets/meowntracker-icon.svg" alt="" /><img src="/assets/meowntracker-wordmark.svg" alt="MeownTracker" /></div>
        <nav>{navItems.map(([value, label, Icon]) => <button className={view === value ? "nav-active" : ""} key={value} onClick={() => setView(value)}>
          <Icon size={18} strokeWidth={2} aria-hidden="true" /><span className="desktop-label">{label}</span><span className="mobile-label">{value === "transactions" ? "Activity" : label}</span>
        </button>)}
          <button className="nav-add" onClick={() => quickAdd()}><Plus size={18} strokeWidth={2.5} aria-hidden="true" /><span>Add transaction</span></button>
        </nav>
        <button className="nav-signout" onClick={() => void signOutUser()}>Sign out</button>
      </aside>
      <section className="app-content">
        <header className="app-header"><div>
          <div className="mobile-brand">{["settings", "transaction-add"].includes(view) && <button onClick={() => setView("home")}>← Back</button>}<img width="36" src="/assets/meowntracker-icon.svg" alt="MeownTracker" /></div>
          <span className="task-space">{space} Space</span><h1>{title[view]}</h1>
        </div><div className="user-actions">
          <button type="button" disabled={syncing} onClick={() => void syncNow()}>{syncing ? "Syncing..." : "Sync now"}</button>
          {view === "home" && <button className="home-settings-button" aria-label="Settings" onClick={() => setView("settings")}><Gear size={20} /></button>}
          {view === "home" && <button className="mobile-gear" aria-label="Settings" onClick={() => setView("settings")}><Gear /></button>}
          <UserAvatar key={user.uid} user={user} /><button onClick={() => void signOutUser()}>Sign out</button>
        </div></header>
        {syncStatus && <p role="status">{syncStatus}</p>}
        {screen()}
      </section>
    </main>
  </FinanceProvider>;
}

export default App;
