import { ApplicationSettings } from "./ApplicationSettings";
import { usePolicy } from "./policy";
import { useEffect, useState } from "react";
import { deleteDoc, deleteField, onSnapshot, runTransaction, serverTimestamp, setDoc } from "firebase/firestore";
import { ChevronDown, ShieldCheck } from "lucide-react";
import { accessCollection, accessRecord, invitation, invitations, superAdminSlot } from "../../shared/firebase/queries";
import { db } from "../../shared/firebase/firebase";
import type { Writer } from "./AccessGate";

const labels: Record<string,string> = {
  super:"Owner · Super Admin", delegate:"Super Admin", admin:"Admin", write:"Write", read:"Read",
  public:"Public", pending:"Pending", blocked:"Blocked", rejected:"Rejected"
};
type Person = {id:string; email:string; role:string; slot?:string};

export function Administration({uid,role}:{uid:string;role:Exclude<Writer,"write">}) {
  const policy = usePolicy();
  const [users,setUsers] = useState<Person[]>([]);
  const [offers,setOffers] = useState<Person[]>([]);
  const [open,setOpen] = useState(false);
  const [tab,setTab] = useState("Requests");
  const [email,setEmail] = useState("");
  const [grant,setGrant] = useState("write");
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [search,setSearch] = useState("");
  const owner = role==="super";
  const superAdmin = owner || role==="delegate";
  const available = ["1","2","3"].filter(slot=>!users.some(u=>u.slot===slot));
  const canPromote = owner && available.length>0;
  const roles = superAdmin ? ["write","read","admin"] : ["write","read"];
  const pending = users.filter(u=>u.role==="pending");
  useEffect(()=>{
    const fail = ()=>setError("Unable to load access records. Refresh to retry.");
    const stopUsers = onSnapshot(accessCollection,s=>setUsers(s.docs.map(d=>({
      id:d.id,email:d.data().email,role:d.data().role,slot:d.data().slot
    }))),fail);
    const stopOffers = onSnapshot(invitations,s=>setOffers(s.docs.map(d=>({
      id:d.id,email:d.id,role:d.data().role
    }))),fail);
    return ()=>{stopUsers();stopOffers()};
  },[]);
  async function save(action:()=>Promise<void>) {
    setError("");
    setBusy(true);
    try { await action(); }
    catch { setError("Access could not be changed. Check the latest status and try again."); }
    finally { setBusy(false); }
  }
  function change(person:Person,next:string) {
    const verb = next==="blocked"?"Block":next==="rejected"?"Reject":"Grant "+labels[next]+" access to";
    if (!window.confirm(verb+" "+person.email+"?")) return;
    void save(()=>runTransaction(db,async tx=>{
      const ref = accessRecord(person.id);
      const current = await tx.get(ref);
      if (current.data()?.role!==person.role) throw Error("Access changed");
      const audit = {changedBy:uid,updatedAt:serverTimestamp()};
      if (next==="delegate") {
        const slot=available[0];
        if (!owner || !slot) throw Error("No Super Admin slots available");
        tx.set(superAdminSlot(slot),{uid:person.id});
        tx.update(ref,{...audit,role:next,slot});
      } else {
        if (person.slot) tx.delete(superAdminSlot(person.slot));
        tx.update(ref,{...audit,role:next,slot:deleteField()});
      }
    }));
  }
  function invite() {
    const address = email.trim().toLowerCase();
    if (address.includes("/") || users.some(u=>u.email===address) || offers.some(o=>o.email===address)) {
      setError("Check the email or manage its existing request, account or invitation.");
      return;
    }
    if (!window.confirm("Preapprove "+address+" for "+labels[grant]+" access?")) return;
    void save(async()=>{
      await setDoc(invitation(address),{role:grant,changedBy:uid,updatedAt:serverTimestamp()});
      setEmail("");
    });
  }
  const rows = tab==="Requests"?pending:tab==="Invitations"?offers:users.filter(u=>u.role!=="pending");
  const matches = rows.filter(u=>u.email.toLowerCase().includes(search.trim().toLowerCase()));
  return <section className="access-admin">
    <button className="access-heading" aria-expanded={open} onClick={()=>setOpen(!open)}>
      <ShieldCheck size={22}/><strong>User management</strong><span>{pending.length} pending</span><ChevronDown size={18}/>
    </button>
    {open && <div className="access-body">
      <p>Each person has a private ledger. Admins can manage access without seeing anyone else’s finances.</p>
      {owner && <p><strong>{3-available.length} of 3 additional Super Admins</strong> · Your owner role is permanent. Promote a verified user from Requests or Users.</p>}
      <div className="access-tabs">{["Requests","Users","Invitations",...(superAdmin?["Application settings"]:[])].map(t=>
        <button key={t} aria-pressed={tab===t} onClick={()=>{setTab(t);setGrant(policy?.defaultRole ?? "write");setSearch("");setError("")}}>{t}</button>)}</div>
      {tab==="Application settings" && policy && superAdmin ? <ApplicationSettings policy={policy} owner={owner}/> : <>
      {tab==="Invitations" && (!policy?.allowInvitations || policy.accessMode==="personal") ? <p>Invitations are disabled.</p> : tab==="Invitations" ? <form onSubmit={e=>{e.preventDefault();invite()}}>
        <p>Preapprove a Google email. Share the site link yourself. No email is sent.</p>
        <input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="Google email" aria-label="Google email"/>
        <select aria-label="Invitation role" value={grant} onChange={e=>setGrant(e.target.value)}>{roles.map(r=><option key={r} value={r}>{labels[r]}</option>)}</select>
        <button className="access-primary" disabled={busy}>Add invitation</button>
      </form> : <input type="search" placeholder="Search email" aria-label="Search email" value={search} onChange={e=>setSearch(e.target.value)}/>}
      {error && <p role="alert">{error}</p>}
      {!matches.length && <p>{search?"No matches.":tab==="Requests"?"No pending requests.":"No entries."}</p>}
      {matches.map(person=><article key={person.id}>
        <div><strong>{person.email}</strong><small>{labels[person.role]}{person.id===uid?" · You":""}</small></div>
        {person.id!==uid && person.role!=="super" && (person.role!=="delegate" || owner) && (person.role!=="admin" || superAdmin) &&
          (tab==="Invitations" ? <button disabled={busy} onClick={()=>void save(()=>deleteDoc(invitation(person.email)))}>Cancel invitation</button> :
          <Actions key={[role,person.role,available.length,policy?.defaultRole].join("-")} person={person}
            roles={[...(policy?.defaultRole==="read"?["read",...roles.filter(r=>r!=="read")]:roles),
              ...(person.role==="delegate" || (canPromote && !["blocked","rejected"].includes(person.role))?["delegate"]:[])]} busy={busy} change={change}/>)}
      </article>)}
      </>}
    </div>}
  </section>;
}

function Actions({person,roles,busy,change}:{person:Person;roles:string[];busy:boolean;change:(p:Person,r:string)=>void}) {
  const [choice,setChoice] = useState(roles.includes(person.role)?person.role:roles[0]);
  const pending = person.role==="pending";
  return <div className="access-actions">
    <select aria-label={"Role for "+person.email} value={choice} onChange={e=>setChoice(e.target.value)}>
      {roles.map(r=><option key={r} value={r}>{labels[r]}</option>)}
    </select>
    <button className="access-primary" disabled={busy || choice===person.role} onClick={()=>change(person,choice)}>{pending?"Approve":roles.includes(person.role)?"Save":"Restore"}</button>
    {person.role!=="blocked" && <button disabled={busy} onClick={()=>change(person,pending?"rejected":"blocked")}>{pending?"Reject":"Block"}</button>}
  </div>;
}
