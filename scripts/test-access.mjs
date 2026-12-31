import assert from "node:assert/strict";
import { initializeApp, deleteApp } from "firebase/app";
import { connectFirestoreEmulator, deleteDoc, deleteField, doc, getDocFromServer, getFirestore, serverTimestamp, setDoc, setLogLevel, updateDoc, writeBatch } from "firebase/firestore";
import { seedAccess } from "./access-fixture.mjs";

const address = process.env.FIRESTORE_EMULATOR_HOST;
assert.match(address ?? "", /^127\.0\.0\.1:\d+$/);
setLogLevel("silent");
const apps = [];
function client(uid,verified=true) {
  const app = initializeApp({projectId:"demo-meowntracker-rules",apiKey:"emulator-only"},uid);
  apps.push(app);
  const db = getFirestore(app);
  connectFirestoreEmulator(db,"127.0.0.1",Number(address.split(":")[1]),{mockUserToken:{
    sub:uid,email:uid+"@example.test",email_verified:verified,firebase:{sign_in_provider:"google.com"}
  }});
  return db;
}
const denied = promise=>assert.rejects(promise,e=>e.code==="permission-denied");
const request = (uid,role="pending")=>({email:uid+"@example.test",role,updatedAt:serverTimestamp()});
const change = (db,uid,role)=>updateDoc(doc(db,"access",uid),{role,changedBy:db.app.name,updatedAt:serverTimestamp()});
const grant = (db,uid,role)=>setDoc(doc(db,"invitations",uid+"@example.test"),{role,changedBy:db.app.name,updatedAt:serverTimestamp()});
try {
  await seedAccess("owner","super");
  await seedAccess("admin","admin");
  const owner=client("owner"),admin=client("admin"),guest=client("guest"),unverified=client("unknown",false);
  const ref=doc(guest,"access/guest");
  const ledger=doc(guest,"users/guest/accounts/cash");
  await denied(setDoc(doc(unverified,"access/unknown"),request("unknown")));
  await denied(setDoc(ref,request("guest","super")));
  await denied(setDoc(ref,request("guest","write")));
  await denied(setDoc(ref,request("owner")));
  await denied(getDocFromServer(ledger));
  await denied(setDoc(doc(guest,"workspaces/new"),{ownerUid:"guest"}));
  await setDoc(ref,request("guest"));
  await denied(setDoc(ledger,{name:"Cash"}));
  await denied(change(guest,"guest","write"));
  await denied(change(admin,"guest","admin"));
  await denied(change(admin,"owner","blocked"));
  await denied(change(owner,"owner","read"));
  await denied(deleteDoc(doc(owner,"access/owner")));
  await denied(change(owner,"guest","super"));
  await change(admin,"guest","write");
  await setDoc(ledger,{name:"Cash"});
  await denied(getDocFromServer(doc(owner,ledger.path)));
  await denied(getDocFromServer(doc(admin,ledger.path)));
  await denied(getDocFromServer(doc(guest,"access/owner")));
  await denied(change(guest,"admin","blocked"));
  await change(owner,"guest","read");
  assert.equal((await getDocFromServer(ledger)).data().name,"Cash");
  await denied(deleteDoc(ledger));
  await denied(setDoc(doc(guest,"users/guest/data/preferences"),{}));
  await denied(setDoc(doc(guest,"workspaces/new"),{ownerUid:"guest"}));
  await change(owner,"guest","blocked");
  await denied(getDocFromServer(ledger));
  await denied(setDoc(ref,request("guest")));
  await denied(deleteDoc(ref));
  await change(owner,"guest","admin");
  await denied(change(admin,"guest","write"));
  await denied(grant(admin,"invitee","admin"));
  await grant(owner,"invitee","admin");
  const invitee=client("invitee");
  const invite=doc(invitee,"invitations/invitee@example.test");
  const claim=doc(invitee,"access/invitee");
  await denied(setDoc(claim,request("invitee","admin")));
  await denied(deleteDoc(invite));
  await writeBatch(invitee).set(claim,request("invitee","admin")).delete(invite).commit();
  assert.equal((await getDocFromServer(claim)).data().role,"admin");
  assert.equal((await getDocFromServer(invite)).exists(),false);
  const promote=(db,id,slot)=>writeBatch(db)
    .set(doc(db,"superAdminSlots",slot),{uid:id})
    .update(doc(db,"access",id),{role:"delegate",slot,changedBy:db.app.name,updatedAt:serverTimestamp()}).commit();
  const demote=(db,id,slot)=>writeBatch(db)
    .delete(doc(db,"superAdminSlots",slot))
    .update(doc(db,"access",id),{role:"write",slot:deleteField(),changedBy:db.app.name,updatedAt:serverTimestamp()}).commit();
  const delegates=["first","second","third","fourth"].map(id=>client(id));
  for (const d of delegates) await setDoc(doc(d,"access",d.app.name),request(d.app.name));
  await denied(promote(admin,"first","1"));
  await denied(change(owner,"first","delegate"));
  await promote(owner,"first","1");
  await promote(owner,"second","2");
  await promote(owner,"third","3");
  await denied(promote(owner,"fourth","4"));
  await denied(promote(owner,"fourth","1"));
  await denied(change(delegates[0],"owner","blocked"));
  await denied(demote(delegates[0],"second","2"));
  await denied(deleteDoc(doc(owner,"superAdminSlots/2")));
  await denied(deleteDoc(doc(owner,"system/owner")));
  await denied(change(owner,"second","read"));
  await denied(getDocFromServer(doc(delegates[0],ledger.path)));
  await change(delegates[0],"fourth","admin");
  await demote(owner,"second","2");
  await denied(change(delegates[1],"fourth","write"));
  await promote(owner,"fourth","2");
  await denied(updateDoc(doc(delegates[0],"system/configuration"),{accessMode:"personal"}));
  await updateDoc(doc(delegates[0],"system/configuration"),{defaultRole:"read"});
  console.log("PASS protected owner, three additional Super Admins, atomic revocation and slot reuse");
  const policy=doc(owner,"system/configuration");
  await denied(updateDoc(doc(admin,"system/configuration"),{accessMode:"public"}));
  await denied(updateDoc(policy,{setupCompleted:false}));
  await denied(setDoc(doc(owner,"system/owner"),{uid:"guest"}));
  const outsider=client("outsider");
  const record=doc(outsider,"access/outsider");
  await denied(setDoc(record,request("outsider","public")));
  await updateDoc(policy,{accessMode:"personal"});
  await denied(getDocFromServer(ledger));
  await denied(setDoc(record,request("outsider")));
  await getDocFromServer(doc(owner,"users/owner"));
  await updateDoc(policy,{accessMode:"public"});
  await setDoc(record,request("outsider","public"));
  const wallet=doc(outsider,"users/outsider/accounts/cash");
  await setDoc(wallet,{name:"Cash"});
  await denied(getDocFromServer(doc(outsider,ledger.path)));
  await updateDoc(policy,{accessMode:"private",allowAccessRequests:false,allowInvitations:false});
  await denied(getDocFromServer(wallet));
  await denied(updateDoc(record,{role:"pending",updatedAt:serverTimestamp()}));
  await denied(grant(owner,"disabled","write"));
  await updateDoc(policy,{allowAccessRequests:true});
  await updateDoc(record,{role:"pending",updatedAt:serverTimestamp()});
  await change(owner,"outsider","blocked");
  await updateDoc(policy,{accessMode:"public"});
  await denied(updateDoc(record,{role:"public",updatedAt:serverTimestamp()}));
  await denied(getDocFromServer(wallet));
  console.log("PASS personal, private and public modes, configuration isolation, block persistence");
  console.log("PASS access requests, verified identities, independent ledgers, role limits, revocation and single-use invitations");
} finally {
  await Promise.all(apps.map(app=>deleteApp(app)));
}
