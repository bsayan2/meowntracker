import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { webkit, expect } from "@playwright/test";
import { seedAccess } from "./access-fixture.mjs";
import { server } from "./mobile-emulator.mjs";

let browser;
try {
  await seedAccess("owner","super");
  await mkdir(".local/access",{recursive:true});
  browser = await webkit.launch();
  const errors=[];
  async function open(uid) {
    const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
    page.on("pageerror",e=>errors.push(e.message));
    page.on("dialog",dialog=>dialog.accept());
    await page.goto("http://127.0.0.1:5197/?fixture="+uid);
    return page;
  }
  async function shot(page,name) {
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:".local/access/"+name+".png",scale:"css"});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  const guest=await open("applicant");
  const button=(page,name)=>page.getByRole("button",{name,exact:true});
  await expect(button(guest,"Request access")).toBeVisible({timeout:30000});
  await shot(guest,"request");
  await button(guest,"Request access").tap();
  await expect(guest.getByText("Awaiting approval")).toBeVisible();
  await shot(guest,"pending");
  const owner=await open("owner");
  await owner.locator(".shared-app-header").getByRole("button",{name:"Settings",exact:true}).tap();
  const panel=owner.locator(".access-admin:visible");
  await panel.locator(".access-heading").tap();
  await expect(panel.getByText("applicant@example.test")).toBeVisible();
  await shot(owner,"approval");
  await button(panel,"Application settings").tap();
  const modes=panel.getByLabel("Access mode");
  await expect(modes).toHaveValue("private");
  await shot(owner,"application");
  await modes.selectOption("personal");
  await button(panel,"Save settings").tap();
  await expect(guest.getByText("Personal installation")).toBeVisible({timeout:15000});
  await modes.selectOption("private");
  await button(panel,"Save settings").tap();
  await expect(guest.getByText("Awaiting approval")).toBeVisible({timeout:15000});
  await button(panel,"Requests").tap();
  await button(panel,"Approve").tap();
  await expect(guest.locator(".dashboard-day-ledger")).toBeVisible({timeout:35000});
  await button(panel,"Users").tap();
  const person=panel.locator("article").filter({hasText:"applicant@example.test"});
  await person.locator("select").selectOption("delegate");
  await button(person,"Save").tap();
  await expect(panel.getByText("1 of 3 additional Super Admins")).toBeVisible({timeout:30000});
  await expect(person.locator("small")).toHaveText("Super Admin");
  await shot(owner,"additional-admin");
  await expect(panel.locator("article").filter({hasText:"owner@example.test"}).filter({hasText:"Owner · Super Admin"}).locator("button")).toHaveCount(0);
  await person.locator("select").selectOption("read");
  await button(person,"Save").tap();
  await expect(guest.locator(".access-reader")).toBeVisible({timeout:30000});
  await expect(guest.locator(".ledger-add")).toHaveCount(0);
  await shot(owner,"users");
  await button(person,"Block").tap();
  await expect(guest.getByText("Access suspended")).toBeVisible({timeout:30000});
  await guest.close();
  await button(panel,"Invitations").tap();
  await panel.getByLabel("Google email").fill("newuser@example.test");
  await panel.getByLabel("Invitation role").selectOption("admin");
  await button(panel,"Add invitation").tap();
  await expect(panel.getByText("newuser@example.test")).toBeVisible();
  await shot(owner,"invitations");
  const invited=await open("newuser");
  await button(invited,"Accept invitation").tap();
  await expect(invited.locator(".dashboard-day-ledger")).toBeVisible({timeout:35000});
  await expect(panel.getByText("newuser@example.test")).toHaveCount(0);
  await button(panel,"Users").tap();
  await owner.setViewportSize({width:1280,height:900});
  await shot(owner,"desktop");
  assert.deepEqual(errors,[]);
  console.log("PASS WebKit request, approval, live downgrade, block, admin invitation and acceptance");
} finally {
  await browser?.close();
  await server.close();
}
