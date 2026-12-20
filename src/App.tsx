import { useEffect, useState } from "react";
import {Settings as Gear} from "lucide-react";
import {Settings} from "./features/Settings";
import {loadPrefs, type Space,type Preferences} from "./state/preferences";
import "./responsive.css";
import type { User } from "firebase/auth";
import { signInWithGoogle, signOutUser, subscribeToAuthChanges } from "./infra/firebase/auth";
import { ensureMainWorkspace } from "./infra/firebase/workspace";
import { AccountsScreen } from "./features/accounts/AccountsScreen";
import { HomeScreen } from "./features/home/HomeScreen";
import { TransactionScreen } from "./features/transactions/TransactionScreen";
import { TransactionsScreen } from "./features/transactions/TransactionsScreen";
import { AnalyticsScreen } from "./features/analytics/AnalyticsScreen";
import { ScheduledScreen } from "./features/schedules/ScheduledScreen";
import { BarChart3, Calendar, Home, Landmark, Plus, ReceiptText, UserRound } from "lucide-react";
import { FinanceProvider } from "./state/FinanceStore";

type View = "home" | "accounts" | "transactions" | "transaction-add" | "analytics" | "scheduled" | "settings";

function UserAvatar({ user }: { user: User }) {
  const [failed, setFailed] = useState(false);
  return user.photoURL && !failed
    ? <img src={user.photoURL} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
    : <span className="user-avatar" aria-label={user.displayName || "Signed-in user"}><UserRound size={20} /></span>;
}

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [view, setView] = useState<View>("home");
  const [prefs,setPrefs]=useState(()=>loadPrefs("guest"));
  const [space,setSpace]=useState<Space>("personal");
  const [initialCategory,setCategory]=useState(""); const [initialType,setInitialType]=useState<"EXPENSE"|"INCOME"|"TRANSFER">("EXPENSE");
  function savePrefs(next:Preferences){if(user)localStorage.setItem("meown-prefs-"+user.uid,JSON.stringify(next));setPrefs(next);}
  function quickAdd(category=""){setInitialType("EXPENSE");setCategory(category);setView("transaction-add");}
  useEffect(() => subscribeToAuthChanges(async (nextUser) => { setUser(nextUser); setLoading(false); if (!nextUser) { setWorkspaceId(null); return; } const preferences=loadPrefs(nextUser.uid);setPrefs(preferences);setSpace(preferences.defaultSpace);try { setWorkspaceId(await ensureMainWorkspace(nextUser)); } catch (workspaceError) { const code = typeof workspaceError === "object" && workspaceError !== null && "code" in workspaceError ? ` (${String(workspaceError.code)})` : ""; setError(`Workspace setup failed${code}: ${workspaceError instanceof Error ? workspaceError.message : "check Firestore rules"}`); } }), []);
  async function signIn() { setError(""); try { await signInWithGoogle(); } catch (authError) { setError(authError instanceof Error ? authError.message : "Google sign-in failed."); } }
  if (loading) return <main className="auth-shell"><section className="auth-panel"><p>Checking authentication…</p></section></main>;
  if (!user) return <main className="auth-shell"><section className="auth-panel"><img className="auth-logo" src="/assets/meowntracker-icon.svg" alt="MeownTracker" /><span className="eyebrow">MEOWNTRACKER</span><h1>Money, made clearer.</h1><p className="muted">A personal and household finance tracker for the things that matter.</p><button className="google-button" onClick={() => void signIn()}>Continue with Google</button>{error && <p className="error">{error}</p>}</section></main>;
  if (!workspaceId) return <main className="auth-shell"><section className="auth-panel"><p className="error">{error || "Preparing your workspace…"}</p></section></main>;
  const navItems = [["home", "Home", Home], ["transactions", "Transactions", ReceiptText], ["accounts", "Accounts", Landmark], ["analytics", "Analytics", BarChart3], ["scheduled", "Scheduled", Calendar],["settings","Settings",Gear]] as const;
  return <FinanceProvider uid={user.uid}><main className={"app-shell view-"+view}><aside className="sidebar"><div className="wordmark"><img src="/assets/meowntracker-icon.svg" alt="" /><img src="/assets/meowntracker-wordmark.svg" alt="MeownTracker" /></div><nav>{navItems.map(([value, label, Icon]) => <button className={view === value ? "nav-active" : ""} key={value} onClick={() => setView(value)}><Icon size={18} strokeWidth={2} aria-hidden="true" /><span className="desktop-label">{label}</span><span className="mobile-label">{value==="transactions"?"Activity":label}</span></button>)}<button className="nav-add" onClick={()=>quickAdd()}><Plus size={18} strokeWidth={2.5} aria-hidden="true" /><span>Add transaction</span></button></nav><button className="nav-signout" onClick={() => void signOutUser()}>Sign out</button></aside><section className="app-content"><header className="app-header"><div><div className="mobile-brand">{["settings","transaction-add"].includes(view)&&<button onClick={()=>setView("home")}>← Back</button>}<img width="36" src="/assets/meowntracker-icon.svg" alt="MeownTracker"/></div><span className="task-space">{space} Space</span><h1>{view === "home" ? "Home" : view === "transactions" ? "Transactions" : view === "transaction-add" ? "Add transaction" : view === "accounts" ? "Accounts & payment modes" : view === "analytics" ? "Analytics" : view==="settings"?"Settings":"Scheduled payments"}</h1></div><div className="user-actions">{view==="home"&&<button className="home-settings-button" aria-label="Settings" onClick={()=>setView("settings")}><Gear size={20}/></button>}{view==="home"&&<button className="mobile-gear" aria-label="Settings" onClick={()=>setView("settings")}><Gear/></button>}<UserAvatar key={user.uid} user={user} /><button onClick={() => void signOutUser()}>Sign out</button></div></header>{view === "home" ? <HomeScreen workspaceId={workspaceId} prefs={prefs} space={space} onSpace={setSpace} onPrivacy={()=>savePrefs({...prefs,privacy:!prefs.privacy})} onAdd={quickAdd} onHistory={()=>setView("transactions")} onSettings={()=>setView("settings")}/> : view === "transactions" ? <TransactionsScreen prefs={prefs} space={space} onSpace={setSpace} onAdd={() => setView("transaction-add")} onBack={() => setView("home")} /> : view === "transaction-add" ? <TransactionScreen initialType={initialType} prefs={prefs} initialCategory={initialCategory} initialSpace={prefs.defaultSpace} onDone={() => setView("transactions")} /> : view === "accounts" ? <AccountsScreen onTransfer={()=>{setInitialType("TRANSFER");setCategory("");setView("transaction-add")}} /> : view === "analytics" ? <AnalyticsScreen /> : view==="settings"?<Settings prefs={prefs} save={savePrefs} userId={user.uid} workspaceId={workspaceId}/>:<ScheduledScreen workspaceId={workspaceId} prefs={prefs}/>}</section></main></FinanceProvider>;
}
export default function RootApp() { return <App />; }

