import { seedAccess } from "./access-fixture.mjs";
import assert from "node:assert/strict";
import { initializeApp, deleteApp } from "firebase/app";
import { collection, connectFirestoreEmulator, deleteDoc, doc, getDocFromServer, getDocs, getFirestore, setDoc, setLogLevel, terminate, updateDoc } from "firebase/firestore";
import { eventSpendingTotals } from "../src/shared/finance/events.ts";

const projectId = "demo-meowntracker-rules";
const address = process.env.FIRESTORE_EMULATOR_HOST;
if (!address || !/^127\.0\.0\.1:\d+$/.test(address)) throw new Error("Run this test with the local Firestore Emulator. No production database is used.");
const [host, port] = address.split(":");
const clients = [];
let checks = 0;
setLogLevel("silent");
function client(uid, label = uid || "anonymous") {
  const app = initializeApp({ projectId, apiKey: "emulator-only", appId: "emulator-only" }, label);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, host, Number(port), uid ? { mockUserToken: { sub: uid, user_id: uid, email:uid+"@example.test",email_verified:true,firebase:{sign_in_provider:"google.com"} } } : undefined);
  clients.push({ app, db });
  return db;
}
async function denied(action) {
  await assert.rejects(action, error => error.code === "permission-denied");
  checks++;
}
await seedAccess("event-owner");
await seedAccess("other-user");
const owner = client("event-owner"), sameUser = client("event-owner", "second-device"), other = client("other-user"), anonymous = client();
const eventPath = "users/event-owner/events/trip";
const transactionPath = "users/event-owner/transactions/";
const event = { name: "Test trip", icon: "✈️", status: "open", createdAt: "2026-12-20T00:00:00Z" };
const expense = { type: "EXPENSE", amountMinor: 10000, sourceAccountId: "cash-wallet", note: "Emulator only", date: "2026-12-20", scope: "personal" };
const allocated = { ...expense, eventId: "trip", eventAmount: 4000 };
async function total(db) {
  const snapshot = await getDocs(collection(db, "users", "event-owner", "transactions"));
  return eventSpendingTotals(snapshot.docs.map(item => ({ ...item.data(), id: item.id }))).trip ?? 0;
}

try {
  await setDoc(doc(owner, eventPath), event);
  assert.equal((await getDocFromServer(doc(sameUser, eventPath))).data().status, "open"); checks++;
  await denied(() => getDocFromServer(doc(other, eventPath)));
  await denied(() => getDocs(collection(other, "users", "event-owner", "events")));
  await denied(() => setDoc(doc(other, eventPath), event));
  await denied(() => getDocFromServer(doc(anonymous, eventPath)));
  await denied(() => setDoc(doc(anonymous, eventPath), event));
  await denied(() => setDoc(doc(owner, "users/event-owner/events/closed-on-create"), { ...event, status: "closed" }));
  await denied(() => updateDoc(doc(owner, eventPath), { status: "invalid" }));
  await denied(() => updateDoc(doc(owner, eventPath), { createdAt: "changed" }));
  await denied(() => setDoc(doc(owner, "users/event-owner/events/empty-name"), { ...event, name: "" }));

  await setDoc(doc(owner, transactionPath + "legacy"), expense);
  await setDoc(doc(owner, transactionPath + "partial"), allocated);
  await setDoc(doc(owner, transactionPath + "full"), { ...allocated, eventAmount: 10000 });
  assert.equal(await total(sameUser), 14000); checks++;
  for (const eventAmount of [0, -1, 10001, 0.5]) {
    await denied(() => setDoc(doc(owner, transactionPath + "invalid"), { ...allocated, eventAmount }));
  }
  await denied(() => setDoc(doc(owner, transactionPath + "orphan"), { ...expense, eventAmount: 500 }));
  await denied(() => setDoc(doc(owner, transactionPath + "missing-amount"), { ...expense, eventId: "trip" }));
  await denied(() => setDoc(doc(owner, transactionPath + "missing-event"), { ...allocated, eventId: "unknown" }));
  for (const type of ["INCOME", "TRANSFER"]) {
    await denied(() => setDoc(doc(owner, transactionPath + "wrong-type"), { ...allocated, type }));
  }
  await denied(() => setDoc(doc(other, "users/other-user/transactions/stolen-event"), allocated));
  await denied(() => getDocFromServer(doc(other, transactionPath + "partial")));
  await denied(() => updateDoc(doc(other, transactionPath + "partial"), { eventAmount: 1000 }));

  await updateDoc(doc(owner, eventPath), { status: "closed" });
  assert.equal((await getDocFromServer(doc(sameUser, eventPath))).data().status, "closed"); checks++;
  assert.equal(await total(sameUser), 14000); checks++;
  await denied(() => setDoc(doc(owner, transactionPath + "new-closed"), allocated));
  await updateDoc(doc(owner, transactionPath + "partial"), { note: "Corrected history", eventAmount: 3000 });
  assert.equal(await total(sameUser), 13000); checks++;
  await deleteDoc(doc(owner, transactionPath + "full"));
  assert.equal(await total(sameUser), 3000); checks++;
  await setDoc(doc(owner, transactionPath + "partial"), expense);
  assert.equal(await total(sameUser), 0); checks++;
  await updateDoc(doc(owner, eventPath), { status: "open" });
  await setDoc(doc(owner, transactionPath + "reopened"), allocated);
  assert.equal(await total(sameUser), 4000); checks++;
  console.log(`PASS: ${checks} event persistence, allocation, history, and UID-isolation checks.`);
} finally {
  for (const { app, db } of clients) { await terminate(db); await deleteApp(app); }
}
