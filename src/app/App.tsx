import { useState, type ComponentProps } from "react";
import type { User } from "firebase/auth";
import { BarChart3, Calendar, ChevronDown, Home, Landmark, LogOut, Plus, ReceiptText, RefreshCw, Settings as Gear, UserRound } from "lucide-react";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import { signOutUser } from "../shared/firebase/auth";
import { FinanceProvider, useFinance } from "../shared/finance/FinanceProvider";
import { EventsProvider } from "../shared/finance/EventsProvider";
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

function AnalyticsRoute({ prefs }: { prefs: ComponentProps<typeof AnalyticsScreen>["prefs"] }) {
  const { accounts, transactions } = useFinance();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = transactions.find(t => t.id === selectedId);
  return <>
    <div hidden={!!selected}><AnalyticsScreen prefs={prefs} onSelectTransaction={t => setSelectedId(t.id)} /></div>
    {selected && <TransactionDetailScreen prefs={prefs} transaction={selected} accounts={accounts} onBack={() => setSelectedId(null)} />}
  </>;
}

function App() {
  const app = useAppController();
  const [displayDate] = useState(() => new Date());
  const [userMenu, setUserMenu] = useState<HTMLElement | null>(null);
  const { user, workspaceId, loading, error, view, setView, goBack, previousView, prefs, prefsReady, savePrefs,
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
        onAdd={() => quickAdd()} onBack={goBack} />;
      case "transaction-add": return <TransactionScreen initialType={initialType} prefs={prefs}
        initialCategory={initialCategory} initialSpace={prefs.defaultSpace} onDone={goBack} />;
      case "accounts": return <AccountsScreen onTransfer={startTransfer} />;
      case "analytics": return <AnalyticsRoute prefs={prefs} />;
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
  const backLabel = `Back to ${previousView === "accounts" ? "Accounts" : previousView === "analytics" ? "Analytics" : title[previousView]}`;

  return <FinanceProvider uid={user.uid}>
    <EventsProvider key={user.uid} uid={user.uid}>
    <main className={`app-shell view-${view}`}>
      <aside className="sidebar">
        <div className="wordmark" aria-label="MeownTracker"><i /><span>meown<b>tracker</b></span></div>
        <nav aria-label="Main navigation">{navItems.map(([value, label, Icon]) => <button aria-current={view === value ? "page" : undefined} className={view === value ? "nav-active" : ""} key={value} onClick={() => setView(value)}>
          <Icon size={18} strokeWidth={2} aria-hidden="true" /><span className="desktop-label">{label}</span><span className="mobile-label">{value === "transactions" ? "Activity" : label}</span>
        </button>)}
          <button className="nav-add" onClick={() => quickAdd()}><Plus size={18} strokeWidth={2.5} aria-hidden="true" /><span>Add transaction</span></button>
        </nav>
      </aside>
      <section className="app-content">
        <header className="app-header"><div>
          <div className="mobile-brand"><img width="36" src="/assets/meowntracker-icon.svg" alt="" /><strong className="mobile-brand-name">MeownTracker</strong></div>
          <span className="task-space">{space} · {displayDate.toLocaleDateString("en-IN", { month: "short", year: "numeric" })}</span>
        </div><div className="user-actions">
          <button className="sync-button" type="button" disabled={syncing} onClick={() => void syncNow()}><RefreshCw size={15} className={syncing ? "spinning" : ""} />{syncing ? "Syncing…" : "Sync"}</button>
          <button className="user-menu-trigger" aria-label="User menu" aria-haspopup="menu" aria-expanded={!!userMenu} onClick={event => setUserMenu(event.currentTarget)}><UserAvatar key={user.uid} user={user} /><span>{user.displayName?.split(" ")[0] || "Account"}</span><ChevronDown size={14} /></button>
          <Menu anchorEl={userMenu} open={!!userMenu} onClose={() => setUserMenu(null)}>
            <MenuItem disabled>{user.displayName || "Signed in"}</MenuItem>
            <MenuItem onClick={() => { setView("settings"); setUserMenu(null); }}><Gear size={16} />&nbsp; Settings</MenuItem>
            <MenuItem onClick={() => { setUserMenu(null); void signOutUser(); }}><LogOut size={16} />&nbsp; Sign out</MenuItem>
          </Menu>
        </div></header>
        {syncStatus && <p role="status">{syncStatus}</p>}
        <div className="page-title">{view === "settings" && <button className="mobile-page-back" aria-label={backLabel} onClick={goBack}>←</button>}<h1><span className="desktop-page-title">{title[view]}</span><span className="mobile-page-title">{view === "accounts" ? "Accounts" : view === "analytics" ? "Analytics" : title[view]}</span></h1></div>
        {screen()}
      </section>
    </main>
    </EventsProvider>
  </FinanceProvider>;
}

export default App;
