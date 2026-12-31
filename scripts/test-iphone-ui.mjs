import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { webkit, expect } from "@playwright/test";
import { server, uid } from "./mobile-emulator.mjs";

let browser;
try {
  browser = await webkit.launch();
  const page = await browser.newPage({
    viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true,
    deviceScaleFactor: 2, timezoneId: "Asia/Kolkata"
  });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await mkdir(".local/iphone", { recursive: true });
  async function check(name) {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({path: ".local/iphone/" + name + ".png", fullPage:false, scale:"css"});
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name);
  }
  await page.goto("http://127.0.0.1:5197");
  await expect(page.locator(".dashboard-day-ledger")).toBeVisible({timeout:30000});
  await page.evaluate(async uid => {
    const { addCloudTransaction } = await import("/mobile-navigation-tools");
    const now = new Date();
    const date = (day) => new Date(now.getFullYear(), now.getMonth(), day, 12).toISOString();
    for (const day of [0,1,4,8,10,16,20,25]) {
      await addCloudTransaction(uid, {type:"EXPENSE",amountMinor:123456,sourceAccountId:"cash-wallet",
        category:"Food",subcategory:"Dining out",paymentModeId:"cash",note:"Lunch "+day,date:date(day),scope:"personal"});
    }
    await addCloudTransaction(uid, {type:"INCOME",amountMinor:12345678,destinationAccountId:"cash-wallet",
      category:"Salary",note:"Payday",date:date(25),scope:"personal"});
  }, uid);
  const rows = page.locator(".dashboard-day-ledger .dashboard-row");
  await expect(rows).toHaveCount(8);
  await expect(rows.locator("small").first()).not.toHaveText(/\d+:\d+/);
  await page.getByRole("button",{name:"Hide income"}).tap();
  await expect(rows).toHaveCount(7);
  await page.reload();
  await expect(rows).toHaveCount(7,{timeout:15000});
  await page.getByRole("button",{name:"Show income"}).tap();
  await expect(rows).toHaveCount(8);
  await page.locator(".dashboard-day-ledger .home-visibility").evaluate(el=>el.scrollIntoView({block:"center"}));
  await check("home");
  await page.locator(".sidebar").getByRole("button",{name:"Activity",exact:true}).tap();
  await check("list");
  await page.getByRole("button",{name:"Calendar",exact:true}).tap();
  await page.locator(".calendar-filter-toggle").tap();
  await expect(page.getByLabel("Search transactions")).toBeVisible();
  await page.locator(".calendar-filter-toggle").tap();
  await page.getByLabel("Previous month").tap();
  await expect(page.locator(".month-grid b")).toHaveCount(1);
  await page.getByRole("button",{name:"This month",exact:true}).tap();
  await page.locator(".month-step [aria-haspopup]").tap();
  await page.getByLabel("Previous year").tap();
  await check("picker");
  await page.getByLabel("Next year").tap();
  await page.locator(".month-options [aria-pressed=true]").tap();
  for (const [width,height] of [[375,667],[390,844],[430,932]]) {
    await page.setViewportSize({width,height});
    await page.locator(".month-calendar").evaluate(el=>el.scrollIntoView({block:"center"}));
    await check("calendar-"+width);
    assert(await page.locator(".month-grid button").evaluateAll(cells => cells.every(c=>c.scrollWidth<=c.clientWidth)));
  }
  await page.locator(".month-grid button").filter({hasText:"25"}).filter({has:page.locator(".positive")}).tap();
  await expect(page.locator(".month-row")).toHaveCount(2);
  await check("day");
  await page.locator(".month-row").filter({hasText:"Lunch 25"}).tap();
  await page.getByPlaceholder("Optional note").fill("Edited lunch");
  await check("edit");
  await page.getByText("Save changes",{exact:true}).tap();
  await expect(page.locator(".month-row").filter({hasText:"Edited lunch"})).toBeVisible();
  assert.deepEqual(errors, []);
  console.log("PASS iPhone WebKit Home visibility, month controls, calendar and edit return");
} finally {
  await browser?.close();
  await server.close();
}
