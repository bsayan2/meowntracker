import { useState } from "react";
import { updateDoc } from "firebase/firestore";
import { configuration } from "../../shared/firebase/queries";
import type { Policy } from "./policy";

export function ApplicationSettings({policy,owner}: {policy:Policy;owner:boolean}) {
  const [mode,setMode] = useState(policy.accessMode);
  const [requests,setRequests] = useState(policy.allowAccessRequests);
  const [invites,setInvites] = useState(policy.allowInvitations);
  const [role,setRole] = useState(policy.defaultRole);
  const [status,setStatus] = useState("");
  async function save() {
    if (mode!==policy.accessMode && !window.confirm(mode==="public"
      ? "Allow verified Google users to create their own ledgers without approval?"
      : mode==="personal" ? "Suspend access for everyone except the Super Admin?"
      : "Require approval for public users? Existing approved roles will stay active.")) return;
    try {
      await updateDoc(configuration,{accessMode:mode,allowAccessRequests:requests,allowInvitations:invites,defaultRole:role});
      setStatus("Settings saved.");
    } catch { setStatus("Could not save. Refresh and try again."); }
  }
  return <div className="access-policy">
    <label>Access mode<select value={mode} onChange={e=>setMode(e.target.value as Policy["accessMode"])}>
      <option value="private">Private</option>{owner && <option value="personal">Personal</option>}<option value="public">Public</option>
    </select></label>
    <p>{mode==="private"?"Only approved users can open their own ledger.":mode==="personal"?"Only the Super Admin can open the app.":"Verified Google users can open their own ledger. Blocks and existing roles still apply."}</p>
    {mode==="private" && <label>Allow access requests<input type="checkbox" checked={requests} onChange={e=>setRequests(e.target.checked)}/></label>}
    {mode!=="personal" && <>
      <label>Allow invitations<input type="checkbox" checked={invites} onChange={e=>setInvites(e.target.checked)}/></label>
      <label>Default approval role<select value={role} onChange={e=>setRole(e.target.value as Policy["defaultRole"])}>
        <option value="write">Write</option><option value="read">Read</option>
      </select></label>
    </>}
    <button className="access-primary" onClick={save}>Save settings</button>
    <p role="status">{status}</p>
  </div>;
}
