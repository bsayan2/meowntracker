import assert from "node:assert/strict";

// The owner token is accepted only by the local emulator. Never target a real project.
export async function seedAccess(uid, role = "write") {
  const host = process.env.FIRESTORE_EMULATOR_HOST;
  assert.match(host ?? "", /^127\.0\.0\.1:\d+$/);
  const config = await fetch("http://" + host + "/v1/projects/demo-meowntracker-rules/databases/(default)/documents/system/configuration", {
    method:"PATCH", headers:{Authorization:"Bearer owner","Content-Type":"application/json"},
    body:JSON.stringify({fields:{accessMode:{stringValue:"private"},setupCompleted:{booleanValue:true},
      defaultRole:{stringValue:"write"},allowAccessRequests:{booleanValue:true},allowInvitations:{booleanValue:true}}})
  });
  assert.equal(config.status,200,await config.text());
  const owner = await fetch("http://" + host + "/v1/projects/demo-meowntracker-rules/databases/(default)/documents/system/owner", {
    method:"PATCH", headers:{Authorization:"Bearer owner","Content-Type":"application/json"},
    body:JSON.stringify({fields:{uid:{stringValue:"owner"}}})
  });
  assert.equal(owner.status,200,await owner.text());
  const response = await fetch("http://" + host + "/v1/projects/demo-meowntracker-rules/databases/(default)/documents/access/" + uid, {
    method:"PATCH", headers:{Authorization:"Bearer owner","Content-Type":"application/json"},
    body:JSON.stringify({fields:{role:{stringValue:role},email:{stringValue:uid+"@example.test"}}})
  });
  assert.equal(response.status,200,await response.text());
}
