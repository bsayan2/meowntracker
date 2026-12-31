import { usePolicy } from "./policy";
import { useEffect, useState, type ReactNode } from "react";
import type { User } from "firebase/auth";
import { onSnapshot, serverTimestamp, setDoc, updateDoc, writeBatch } from "firebase/firestore";
import { signInWithGoogle, signOutUser, subscribeToAuthChanges } from "../../shared/firebase/auth";
import { db } from "../../shared/firebase/firebase";
import { accessRecord, invitation } from "../../shared/firebase/queries";
import { FinanceProvider, useFinance } from "../../shared/finance/FinanceProvider";
import { initialPrefs } from "../../shared/models/preferences";
import { rupees } from "../../shared/formatMoney";
import { TransactionsScreen } from "../transactions/TransactionsScreen";
import "./access.css";

export type Writer = "super" | "delegate" | "admin" | "write";
type Render = (user: User, role: Writer) => ReactNode;

function Panel({children}: {children: ReactNode}) {
  return <main className="auth-shell"><section className="auth-panel access-panel">
    <img className="auth-logo" src="/assets/meowntracker-icon.svg" alt="MeownTracker" />
    <span className="eyebrow">MEOWNTRACKER</span>{children}
  </section></main>;
}

export function AccessGate({children}: {children: Render}) {
  const [user,setUser] = useState<User | null>();
  const [error,setError] = useState("");
  useEffect(()=>subscribeToAuthChanges(setUser),[]);
  async function signIn() {
    setError("");
    try { await signInWithGoogle(); }
    catch { setError("Could not sign in with Google. Please try again."); }
  }
  if (user === undefined) return <Panel>Checking authentication…</Panel>;
  if (!user) return <Panel>
    <h1>Money, made clearer.</h1>
    <p className="muted">A personal and household finance tracker for the things that matter.</p>
    <button className="google-button" onClick={signIn}>Continue with Google</button>
    {error && <p role="alert">{error}</p>}
  </Panel>;
  return <Membership key={user.uid} user={user}>{children}</Membership>;
}

function Membership({user,children}: {user:User; children:Render}) {
  const policy = usePolicy();
  const [role,setRole] = useState<string>();
  const [offer,setOffer] = useState("");
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const email = user.email?.toLowerCase() ?? "";
  useEffect(()=>onSnapshot(accessRecord(user.uid),{includeMetadataChanges:true},snapshot=>{
    if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return;
    setRole(snapshot.exists() ? snapshot.data().role ?? "blocked" : "unknown");
  },()=>setRole("error")),[user.uid]);
  useEffect(()=>{
    if (role !== "unknown" || !email || email.includes("/")) return;
    return onSnapshot(invitation(email),{includeMetadataChanges:true},snapshot=>{
      if (!snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites)
        setOffer(snapshot.data()?.role ?? "none");
    },()=>setOffer("none"));
  },[role,email]);

  const publicMode = policy?.accessMode==="public";
  const invited = policy?.allowInvitations && role==="unknown" && offer && offer!=="none";
  async function request() {
    setBusy(true);
    setError("");
    try {
      const ref = accessRecord(user.uid);
      const data = {email,updatedAt:serverTimestamp()};
      if (!invited) {
        const next = publicMode ? "public" : "pending";
        if (role==="unknown") await setDoc(ref,{...data,role:next});
        else await updateDoc(ref,{updatedAt:serverTimestamp(),role:next});
      }
      else {
        const batch = writeBatch(db);
        batch.set(ref,{...data,role:offer});
        batch.delete(invitation(email));
        await batch.commit();
      }
    } catch { setError("Could not complete your request. Refresh and try again."); }
    finally { setBusy(false); }
  }

  const exit = <button className="access-out" onClick={()=>void signOutUser()}>Sign out</button>;
  if (policy===undefined || !role) return <Panel>Checking access…{exit}</Panel>;
  if (!policy) return <Panel><h1>Setup required</h1><p>Ask the project owner to run the setup wizard. Existing ledgers stay in this Firebase project.</p><button className="primary-button" onClick={()=>location.reload()}>Retry</button>{exit}</Panel>;
  if (policy.accessMode==="personal" && role!=="super") return <Panel><h1>Personal installation</h1><p>Only the owner can sign in.</p>{exit}</Panel>;
  if (publicMode && role==="public") return children(user,"write");
  if (role==="super" || role==="delegate" || role==="admin" || role==="write") return children(user,role);
  if (role==="read") return <FinanceProvider uid={user.uid} readOnly><Reader/></FinanceProvider>;
  const ready = (role==="unknown" && offer) || role==="public" || (publicMode && role==="pending");
  if (ready && !publicMode && !invited && !policy.allowAccessRequests)
    return <Panel><h1>Requests are closed</h1><p>Contact your administrator.</p>{exit}</Panel>;
  return <Panel>
    <h1>{busy ? "Confirming access…" : ready ? invited ? "You’re invited" : publicMode ? "Open your ledger" : "Request access" :
      role==="pending" ? "Awaiting approval" : role==="rejected" ? "Request declined" :
      role==="blocked" ? "Access suspended" : role==="error" ? "Unable to verify access" : "Checking access…"}</h1>
    <p>{email}</p>
    {ready && !busy && <><p className="muted">{!invited && publicMode ? "Your ledger is private to your Google account." : !invited
      ? "An administrator will review your Google email. Your ledger stays private."
      : "You’ve been granted "+offer+" access to your own ledger."}</p>
      <button className="google-button" onClick={request} disabled={busy}>{invited?"Accept invitation":publicMode?"Continue":"Request access"}</button></>}
    {role==="pending" && <p>Your request has been sent. Your ledger will open here once approved.</p>}
    {(role==="blocked" || role==="rejected") && <p>Contact the administrator to review your access.</p>}
    {role==="error" && <button className="primary-button" onClick={()=>location.reload()}>Retry</button>}
    {error && <p role="alert">{error}</p>}
    <button className="access-out" onClick={()=>void signOutUser()}>Sign out</button>
  </Panel>;
}

function Reader() {
  const { accounts } = useFinance();
  return <main className="access-reader">
    <header><h1>My ledger</h1><button onClick={()=>void signOutUser()}>Sign out</button></header>
    <p>Read only · Contact your administrator to request write access.</p>
    {!accounts.length && <p>No accounts yet.</p>}
    {accounts.map(account=><article key={account.id}>{account.name}<strong>{rupees(account.currentBalanceMinor)}</strong></article>)}
    <TransactionsScreen prefs={initialPrefs} />
  </main>;
}
