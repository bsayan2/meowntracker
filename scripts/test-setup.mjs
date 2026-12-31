import assert from "node:assert/strict";
import { planAccess } from "./setup.mjs";

const host=process.env.FIRESTORE_EMULATOR_HOST;
assert.match(host??"",/^127\.0\.0\.1:\d+$/);
const database="projects/demo-meowntracker-rules/databases/(default)/documents";
const root="http://"+host+"/v1/"+database;
const headers={Authorization:"Bearer owner","Content-Type":"application/json"};
const email="owner@example.test";
const client={
  database,deploymentEmail:email,
  async lookup(address) {
    return {email:address,localId:address.split("@")[0],emailVerified:true,providerUserInfo:[{providerId:"google.com",email:address}]};
  },
  async read(path) {
    const result=await fetch(root+"/"+path,{headers});
    if (result.status===404) return null;
    assert.equal(result.status,200);
    return result.json();
  },
  async commit(writes) {
    const result=await fetch(root+":commit",{method:"POST",headers,body:JSON.stringify({writes})});
    assert.equal(result.status,200,await result.text());
  }
};
await assert.rejects(planAccess(client,"different@example.test","setup"),/active Firebase CLI/);
const plan=await planAccess(client,undefined,"setup");
assert.equal(plan.mode,"private");
assert.equal(plan.writes.length,3);
await client.commit(plan.writes);
assert.deepEqual((await planAccess(client,email,"setup","public")).writes,[]);
assert.equal((await planAccess(client,email,"verify")).mode,"private");
await assert.rejects(planAccess(client,"other@example.test","recover"),/Owner UID differs/);
await assert.rejects(planAccess({...client,lookup:async()=>null},email,"setup"),/Sign in once/);
await client.commit([{update:{name:database+"/users/owner/accounts/test",fields:{name:{stringValue:"Original"}}}},
  {delete:database+"/access/owner"}]);
const original=await client.read("users/owner/accounts/test");
await assert.rejects(planAccess(client,email,"verify"),/needs repair/);
const recovery=await planAccess(client,email,"recover");
assert.equal(recovery.writes.length,1);
await client.commit(recovery.writes);
assert.deepEqual(await client.read("users/owner/accounts/test"),original);
assert.deepEqual((await planAccess(client,email,"verify")).writes,[]);
console.log("PASS private setup, idempotent updates, wrong UID refusal, role repair and unchanged ledger");
