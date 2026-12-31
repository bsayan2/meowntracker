import { seedAccess } from "./access-fixture.mjs";
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { createServer } from "vite";
import { chromium, expect } from "@playwright/test";

if (process.env.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:8085") throw new Error("This browser check only runs against the isolated emulator.");
const uid = "browser-events-owner";
await seedAccess(uid);
const server = await createServer({
  devtools: false,
  server: { host: "127.0.0.1", port: 5194, strictPort: true },
  plugins: [{
    name: "isolated-events-browser-fixture", enforce: "pre",
    load(id) {
      const path = id.split("?")[0].replaceAll("\\", "/");
      if (path.endsWith("/src/shared/firebase/firebase.ts")) return `
        import { initializeApp } from 'firebase/app';
        import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore';
        export const app = initializeApp({projectId:'demo-meowntracker-rules',apiKey:'emulator-only',appId:'emulator-only'}, 'browser-events');
        export const db = getFirestore(app);
        connectFirestoreEmulator(db,'127.0.0.1',8085,{mockUserToken:{email:'${uid}@example.test',email_verified:true,firebase:{sign_in_provider:'google.com'},sub:'${uid}',user_id:'${uid}'}});
        export const auth = null;
      `;
      if (path.endsWith("/src/shared/firebase/auth.ts")) return `
        export function subscribeToAuthChanges(callback) { callback({uid:'${uid}',displayName:'UI test',email:'test@example.test',photoURL:null}); return () => {}; }
        export async function signInWithGoogle() { throw new Error('Google sign-in is not used in emulator checks'); }
        export async function signOutUser() {}
      `;
    },
  }],
});
await server.listen();
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined, headless: true });
await mkdir(".local/event-ui-checks", { recursive: true });
const errors = [];
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
page.on("pageerror", error => errors.push(error.message));
page.on("dialog", dialog => dialog.accept());

async function settings(target = page, mobile = false) {
  if (mobile) {
    await target.locator(".shared-app-header").getByRole("button", {name:"Settings",exact:true}).click();
  } else await target.locator(".sidebar").getByRole("button", { name: "Settings", exact: true }).click();
  await target.getByRole("tab", { name: mobile ? "Cat & Events" : "Categories & Events", exact: true }).click();
  await target.locator(".settings-events").scrollIntoViewIfNeeded();
}
async function add(target = page, mobile = false) {
  if (mobile) {
    await target.getByRole("button", { name: "Back to Home", exact: true }).click();
    await target.getByRole("button", { name: "Log transaction", exact: true }).click();
  } else {
    await target.locator(".sidebar").getByRole("button", { name:"Transactions",exact:true }).click();
    await target.locator(".sidebar").getByRole("button", { name: "Add transaction", exact: true }).click();
  }
  await expect(target.getByLabel("Transaction amount", { exact: true })).toBeVisible();
}
async function bank(target = page) {
  await target.getByRole("combobox", { name: "Source account", exact: true }).click();
  await target.getByRole("option", { name: "Test Bank", exact: true }).click();
  await expect(target.locator(".transaction-payment-modes").getByRole("button", { name: "UPI", exact: true })).toBeVisible();
  await expect(target.locator(".transaction-payment-modes").getByRole("button", { name: "Debit Card", exact: true })).toBeVisible();
}
async function eventTotal(name, total) {
  const row = page.locator(".event-item").filter({ has: page.getByText(name, { exact: true }) });
  await expect(row.locator(".event-item-total strong")).toHaveText(total);
  return row;
}
async function edit(note) {
  await page.locator(".sidebar").getByRole("button",{name:"Transactions",exact:true}).click();
  await page.locator(".sidebar").getByRole("button", { name: "Transactions", exact: true }).click();
  await page.locator(".ledger-entry").filter({ hasText: note }).click();
  await expect(page.getByRole("heading", { name: "Transaction detail", exact: true })).toBeVisible();
}
async function noOverflow(target) {
  assert.ok(await target.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "Horizontal overflow");
}

try {
  await page.goto("http://127.0.0.1:5194", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Home", exact: true })).toBeVisible({ timeout: 30000 });
  await page.locator(".sidebar").getByRole("button", { name: "Accounts", exact: true }).click();
  await page.getByRole("button", { name: "Add account", exact: true }).click();
  await page.getByLabel("Account name", { exact: true }).fill("Test Bank");
  await page.getByLabel("Opening balance (INR)", { exact: true }).fill("1000");
  await page.getByRole("button", { name: "○ Debit Card", exact: true }).click();
  await page.getByRole("button", { name: "Save account", exact: true }).click();
  await expect(page.getByRole("button", { name: "Edit Test Bank account", exact: true })).toBeVisible();

  await settings();
  await page.getByLabel("New event name", { exact: true }).fill("Goa Trip");
  await page.getByRole("button", { name: "Add event", exact: true }).click();
  await eventTotal("Goa Trip", "₹0");
  await page.getByLabel("New event name", { exact: true }).fill("Wedding");
  await page.getByRole("button", { name: "Add event", exact: true }).click();
  await page.getByRole("button", { name: "Close Wedding event", exact: true }).click();
  await expect(page.getByRole("button", { name: "Reopen Wedding event", exact: true })).toHaveText("Closed");
  await page.screenshot({ path: ".local/event-ui-checks/desktop-events.png" });
  console.log("PASS Settings creates open events and closes independently of categories.");

  await add();
  await page.getByLabel("Transaction amount", { exact: true }).fill("100");
  await page.getByLabel("Note or merchant", { exact: true }).fill("Partial trip");
  await bank();
  await page.locator(".transaction-payment-modes").getByRole("button", { name: "Debit Card", exact: true }).click();
  const allocation = page.getByRole("group", { name: "Event allocation", exact: true });
  await expect(allocation.getByRole("button", { name: "None", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(allocation.getByRole("button", { name: /Wedding/ })).toHaveCount(0);
  await allocation.getByRole("button", { name: /Goa Trip/ }).click();
  await page.getByLabel("Amount for event (₹)", { exact: true }).fill("40");
  await expect(allocation.getByRole("button", { name: /Goa Trip/ })).toHaveAttribute("aria-pressed", "true");
  await page.mouse.move(0, 0);
  await expect(allocation.getByRole("button", { name: /Goa Trip/ })).toHaveCSS("background-color", "rgb(17, 17, 17)");
  await page.screenshot({ path: ".local/event-ui-checks/desktop-allocation.png" });
  await page.getByRole("button", { name: "Save expense", exact: true }).click();
  await expect(page.locator(".ledger-entry").filter({ hasText: "Partial trip" })).toBeVisible();
  await settings(); await eventTotal("Goa Trip", "₹40");
  console.log("PASS Paid-from chips and partial allocation save through real Firestore adapters.");

  await add();
  await page.getByLabel("Transaction amount", { exact: true }).fill("200");
  await page.getByLabel("Note or merchant", { exact: true }).fill("Full trip");
  await bank();
  await page.getByRole("group", { name: "Event allocation", exact: true }).getByRole("button", { name: /Goa Trip/ }).click();
  await expect(page.getByLabel("Amount for event (₹)", { exact: true })).toHaveValue("");
  await page.getByRole("button", { name: "Save expense", exact: true }).click();
  await expect(page.locator(".ledger-entry").filter({ hasText: "Full trip" })).toBeVisible();
  await settings(); await eventTotal("Goa Trip", "₹240");
  console.log("PASS Blank event amount defaults to the full expense.");

  await add();
  await page.getByLabel("Transaction amount", { exact: true }).fill("100");
  await page.getByRole("group", { name: "Event allocation", exact: true }).getByRole("button", { name: /Goa Trip/ }).click();
  await page.getByLabel("Amount for event (₹)", { exact: true }).fill("101");
  await page.getByRole("button", { name: "Save expense", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("no more than the transaction amount");
  await page.getByLabel("Amount for event (₹)", { exact: true }).fill("0");
  await page.getByRole("button", { name: "Save expense", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("greater than zero");
  await page.getByRole("group", { name: "Event allocation", exact: true }).getByRole("button", { name: "None", exact: true }).click();
  await expect(page.getByLabel("Amount for event (₹)", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Back", exact:true }).click();
  console.log("PASS Invalid allocation limits are rejected and None removes the amount field.");

  await edit("Partial trip");
  await expect(page.getByLabel("Amount for event (₹)", { exact: true })).toHaveValue("40");
  await page.getByLabel("Transaction amount", { exact: true }).fill("120");
  await page.getByLabel("Amount for event (₹)", { exact: true }).fill("50");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.locator(".ledger-entry").filter({ hasText: "Partial trip" })).toBeVisible();
  await settings(); await eventTotal("Goa Trip", "₹250");
  await page.getByRole("button", { name: "Close Goa Trip event", exact: true }).click();
  await expect(page.getByRole("button", { name: "Reopen Goa Trip event", exact: true })).toHaveText("Closed");
  await eventTotal("Goa Trip", "₹250");
  await add();
  await expect(page.getByRole("group", { name: "Event allocation", exact: true }).getByRole("button", { name: /Goa Trip/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Back", exact:true }).click();
  await edit("Partial trip");
  await expect(page.getByRole("group", { name: "Event allocation", exact: true }).getByRole("button", { name: /Goa Trip \(closed\)/ })).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("Note or merchant", { exact: true }).fill("Corrected partial trip");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.locator(".ledger-entry").filter({ hasText: "Corrected partial trip" })).toBeVisible();
  console.log("PASS Closed events hide from new expenses while existing historical edits remain valid.");

  await edit("Full trip");
  await page.getByRole("button", { name: "Delete entry", exact: true }).click();
  await expect(page.locator(".ledger-entry").filter({ hasText: "Full trip" })).toHaveCount(0);
  await settings(); await eventTotal("Goa Trip", "₹50");
  await edit("Corrected partial trip");
  await page.getByRole("group", { name: "Event allocation", exact: true }).getByRole("button", { name: "None", exact: true }).click();
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.locator(".ledger-entry").filter({ hasText: "Corrected partial trip" })).toBeVisible();
  await settings(); await eventTotal("Goa Trip", "₹0");
  await page.getByRole("button", { name: "Reopen Goa Trip event", exact: true }).click();
  await expect(page.getByRole("button", { name: "Close Goa Trip event", exact: true })).toHaveText("Open");
  await page.locator(".sidebar").getByRole("button", { name: "Accounts", exact: true }).click();
  await expect(page.getByRole("button", { name: "Edit Test Bank account", exact: true })).toContainText("₹880");
  console.log("PASS Delete/reallocate recalculates totals and preserves the correct ₹880 account balance.");

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
  mobile.on("pageerror", error => errors.push(error.message));
  await mobile.goto("http://127.0.0.1:5194", { waitUntil: "domcontentloaded" });
  await expect(mobile.getByRole("button", { name: "Log transaction", exact: true })).toBeVisible({ timeout: 30000 });
  await settings(mobile, true);
  await expect(mobile.locator(".event-item").filter({ hasText: "Goa Trip" })).toContainText("Open");
  await noOverflow(mobile);
  await mobile.screenshot({ path: ".local/event-ui-checks/mobile-events.png" });
  await add(mobile, true);
  await mobile.getByLabel("Transaction amount", { exact: true }).fill("100");
  await bank(mobile);
  const boxes = await mobile.locator(".detail-merchant,.detail-date,.detail-account-pair,.detail-space-field").evaluateAll(nodes => Object.fromEntries(nodes.map(node => [node.className, node.getBoundingClientRect().top])));
  assert.ok(boxes["detail-merchant"] < boxes["detail-date"], "Note must precede date");
  assert.ok(boxes["detail-date"] < boxes["detail-pair detail-account-pair detail-payment-panel"], "Date must precede Paid from");
  assert.ok(boxes["detail-pair detail-account-pair detail-payment-panel"] < boxes["detail-space-field"], "Account must precede Space");
  await mobile.getByRole("group", { name: "Event allocation", exact: true }).getByRole("button", { name: /Goa Trip/ }).click();
  await mobile.getByLabel("Amount for event (₹)", { exact: true }).fill("25");
  await noOverflow(mobile);
  await mobile.getByLabel("Amount for event (₹)", { exact: true }).evaluate(input => input.scrollIntoView({ block: "center" }));
  await mobile.mouse.move(0, 0);
  await mobile.screenshot({ path: ".local/event-ui-checks/mobile-allocation.png" });
  console.log("PASS Second browser receives synced events; mobile order, chips, allocation input and width verified.");
  await mobile.getByLabel("Note or merchant", { exact: true }).fill("Mobile event expense");
  await mobile.getByRole("button", { name: "Save expense", exact: true }).click();
  await expect(mobile.locator(".dashboard-day-ledger .dashboard-row").filter({ hasText: "Mobile event expense" })).toBeVisible();
  await settings(); await eventTotal("Goa Trip", "₹25");
  await page.getByRole("tab", { name: "Data & Backup", exact: true }).click();
  const jsonDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "JSON Backup", exact: true }).click();
  const json = JSON.parse(await readFile(await (await jsonDownload).path(), "utf8"));
  assert.equal(json.events.length, 2);
  assert.equal(json.transactions.find(item => item.note === "Mobile event expense").eventAmount, 2500);
  const csvDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "CSV", exact: true }).click();
  const csv = await readFile(await (await csvDownload).path(), "utf8");
  assert.ok(csv.includes('"Goa Trip"') && csv.includes('"25"') && csv.includes("eventAmount"));
  await page.getByRole("button", { name: "Reset data", exact: true }).click();
  await page.getByLabel("Type RESET to continue", { exact: true }).fill("RESET");
  await page.getByRole("button", { name: "Reset everything", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Home", exact: true })).toBeVisible({ timeout: 30000 });
  await settings();
  await expect(page.locator(".event-item")).toHaveCount(0);
  await expect(page.getByText("Make room for the big moments.", { exact: true })).toBeVisible();
  console.log("PASS JSON/CSV include event definitions/allocations, and reset clears events with the ledger.");
  assert.deepEqual(errors, []);
  console.log("PASS Event browser integration checks completed without production data or Google sign-in.");
} finally {
  await browser.close();
  await server.close();
}
