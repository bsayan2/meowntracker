import { seedAccess } from "./access-fixture.mjs";
import assert from "node:assert/strict";
import { createServer } from "vite";
import { chromium, expect } from "@playwright/test";

if (process.env.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:8085") throw new Error("Run this check against the isolated Firestore Emulator only.");
const uid = "transaction-order-owner";
await seedAccess(uid);
const server = await createServer({
  devtools: false,
  server: { host: "127.0.0.1", port: 5195, strictPort: true },
  plugins: [{
    name: "transaction-order-emulator-fixture", enforce: "pre",
    resolveId(id) { if (id === "/transaction-order-tools") return "\0transaction-order-tools"; },
    load(id) {
      if (id === "\0transaction-order-tools") return `
        export * from 'firebase/firestore';
        export * from '/src/shared/firebase/queries.ts';
        export * from '/src/shared/firebase/ledger.ts';
        export * from '/src/features/schedules/api.ts';
        export * from '/src/features/schedules/scheduleProcessor.ts';
      `;
      const path = id.split("?")[0].replaceAll("\\", "/");
      if (path.endsWith("/src/shared/firebase/firebase.ts")) return `
        import { initializeApp } from 'firebase/app';
        import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
        export const app = initializeApp({projectId:'demo-meowntracker-rules',apiKey:'emulator-only',appId:'emulator-only'});
        export const db = getFirestore(app);
        connectFirestoreEmulator(db,'127.0.0.1',8085,{mockUserToken:{email:'${uid}@example.test',email_verified:true,firebase:{sign_in_provider:'google.com'},sub:'${uid}',user_id:'${uid}'}});
        export const auth = null;
      `;
      if (path.endsWith("/src/shared/firebase/auth.ts")) return `
        export function subscribeToAuthChanges(callback) { callback({uid:'${uid}',displayName:'Order check',email:'order@example.test',photoURL:null}); return () => {}; }
        export async function signInWithGoogle() { throw new Error('This test never signs in to Google'); }
        export async function signOutUser() {}
      `;
    },
  }],
});
await server.listen();
let browser;
try {
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined, headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("http://127.0.0.1:5195");
  await expect(page.locator(".dashboard-recent")).toBeVisible({ timeout: 30000 });
  const day = await page.evaluate(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  });
  const yesterday = await page.evaluate(() => {
    const now = new Date(); now.setDate(now.getDate() - 1);
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  });
  async function add(note, date = day) {
    await page.locator(".sidebar").getByRole("button", { name: "Add transaction", exact: true }).click();
    await page.getByLabel("Transaction amount", { exact: true }).fill("10");
    await page.getByLabel("Note or merchant", { exact: true }).fill(note);
    await page.locator(".detail-date input").fill(date);
    await page.getByRole("combobox", { name: "Source account", exact: true }).click();
    await page.getByRole("option", { name: "Cash Wallet", exact: true }).click();
    await page.getByRole("button", { name: "Save expense", exact: true }).click();
    await expect(page.locator(".dashboard-recent")).toBeVisible();
  }
  const expected = ["Order third", "Order second", "Order first", "Order backdated"];
  if (yesterday.slice(0,7) !== day.slice(0,7)) expected.pop();
  const homeNotes = target => target.locator(target === page ? ".dashboard-recent .dashboard-row strong" : ".dashboard-day-ledger .dashboard-row strong").filter({ hasText: /^Order / });
  await add("Order first"); await add("Order second"); await add("Order third"); await add("Order backdated", yesterday);
  await expect(homeNotes(page)).toHaveText(expected);
  const records = () => page.evaluate(async uid => {
    const { getDocs, Timestamp, userTransactionCollection } = await import("/transaction-order-tools");
    const snapshot = await getDocs(userTransactionCollection(uid));
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data(), createdAt: doc.data().createdAt instanceof Timestamp ? doc.data().createdAt.toMillis() : null }));
  }, uid);
  const before = await records();
  assert.ok(before.every(item => Number.isFinite(item.createdAt)));
  assert.equal(new Set(before.filter(item => item.note !== "Order backdated").map(item => item.date)).size, 1);
  console.log("PASS Equal selected dates sort newest-added first; backdated entries stay on their day.");

  await page.locator(".dashboard-recent .dashboard-row").filter({ hasText: "Order first" }).click();
  await page.getByLabel("Note or merchant", { exact: true }).fill("Order first edited");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  expected[2] = "Order first edited";
  await expect(homeNotes(page)).toHaveText(expected);
  const original = before.find(item => item.note === "Order first");
  assert.equal((await records()).find(item => item.id === original.id).createdAt, original.createdAt);

  // Verify the adapter preserves the raw Firestore timestamp even if a caller supplies another time.
  await page.evaluate(async ({ uid, id }) => {
    const { getDoc, userTransaction, updateCloudTransaction } = await import("/transaction-order-tools");
    const doc = await getDoc(userTransaction(uid, id));
    await updateCloudTransaction(uid, { ...doc.data(), id }, { createdAt: 0 });
  }, { uid, id: original.id });
  assert.equal((await records()).find(item => item.id === original.id).createdAt, original.createdAt);
  await page.reload();
  await expect(homeNotes(page)).toHaveText(expected);
  console.log("PASS Edits preserve creation timestamps and ordering across reloads.");

  const mobile = await browser.newPage({ viewport: { width: 393, height: 852 } });
  mobile.on("pageerror", error => errors.push(error.message));
  await mobile.goto("http://127.0.0.1:5195");
  await expect(homeNotes(mobile)).toHaveText(expected, { timeout: 30000 });
  await page.locator(".sidebar").getByRole("button", { name: "Transactions", exact: true }).click();
  await expect(page.locator(".ledger-entry .ledger-merchant strong").filter({ hasText: /^Order / })).toHaveText(expected);
  await mobile.locator(".sidebar").getByRole("button", { name: "Activity", exact: true }).click();
  await expect(mobile.locator(".ledger-mobile-list button > span > strong").filter({ hasText: /^Order / })).toHaveText(expected);
  await page.locator(".sidebar").getByRole("button", { name: "Analytics", exact: true }).click();
  await expect(page.locator(".analytics-transaction strong").filter({ hasText: /^Order / })).toHaveText(expected);
  console.log("PASS Home, Activity and Analytics agree across desktop and a second mobile browser.");

  await page.evaluate(async ({ uid, day }) => {
    const { getDocs, Timestamp, userAccountCollection, userTransactionCollection, setCloudAccountBalance, createSchedule, syncDueSchedules } = await import("/transaction-order-tools");
    const accounts = await getDocs(userAccountCollection(uid));
    const wallet = accounts.docs.find(item => item.id === "cash-wallet");
    await setCloudAccountBalance(uid, { ...wallet.data(), id: wallet.id }, 100000);
    await createSchedule(uid, { name: "Order scheduled", type: "EXPENSE", amountMinor: 100, sourceAccountId: wallet.id,
      category: "Food", paymentModeId: "cash", scope: "personal", frequency: "yearly", startDate: day, nextDueDate: day, active: true, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone });
    await syncDueSchedules(uid);
    const docs = await getDocs(userTransactionCollection(uid));
    for (const note of ["Balance adjustment", "Order scheduled"]) {
      const data = docs.docs.find(item => item.data().note === note)?.data();
      if (!(data?.createdAt instanceof Timestamp)) throw new Error(`Missing creation timestamp for ${note}`);
    }
  }, { uid, day });
  console.log("PASS Balance adjustments and processed schedules also receive server creation timestamps.");
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
