import assert from "node:assert/strict";
import { createServer } from "vite";
import { chromium, expect } from "@playwright/test";

if (process.env.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:8085") throw new Error("Run this check against the isolated Firestore Emulator only.");
const uid = "mobile-navigation-owner";
const server = await createServer({
  devtools: false,
  server: { host: "127.0.0.1", port: 5197, strictPort: true },
  plugins: [{
    name: "mobile-navigation-emulator-fixture", enforce: "pre",
    resolveId(id) { if (id === "/mobile-navigation-tools") return "\0mobile-navigation-tools"; },
    load(id) {
      if (id === "\0mobile-navigation-tools") return `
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
        connectFirestoreEmulator(db,'127.0.0.1',8085,{mockUserToken:{sub:'${uid}',user_id:'${uid}'}});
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
const {mkdir,writeFile,access}=await import('node:fs/promises');
const {setTimeout:delay}=await import('node:timers/promises');
let browser;
try {
 browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH||undefined,channel:process.env.PLAYWRIGHT_EXECUTABLE_PATH?undefined:process.env.PLAYWRIGHT_CHANNEL||undefined,headless:process.env.HEADFUL!=='1'});
 const page=await browser.newPage({viewport:{width:393,height:852}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await mkdir('.local/mobile-navigation-checks',{recursive:true});
 await page.goto('http://127.0.0.1:5197');
 const shell=page.locator('.app-shell'),header=page.locator('.shared-app-header');
 const active=()=>page.locator('.app-view:not([hidden])');
 async function tab(name){await page.locator('.sidebar').getByRole('button',{name,exact:true}).click();await expect(page.locator('.sidebar button[aria-current=page]')).toHaveAccessibleName(name);}
 async function controls(){for(const label of ['Sync now','Settings','User menu'])await expect(header.getByRole('button',{name:label,exact:true})).toBeVisible();assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
 await expect(header).toBeVisible({timeout:30000});
 await page.evaluate(async uid=>{
  const {getDocs,userAccountCollection,createCloudAccount,addCloudTransaction}=await import('/mobile-navigation-tools');
  const {initialPrefs}=await import('/src/shared/models/preferences.ts');
  const {saveCloudPreferences}=await import('/src/shared/firebase/preferences.ts');
  await saveCloudPreferences(uid,{...initialPrefs,budget:20000});
  await createCloudAccount(uid,{name:'UI Bank',type:'bank',openingBalanceMinor:1000000,paymentModes:[{id:'upi',name:'UPI',enabled:true}]});
  const accounts=await getDocs(userAccountCollection(uid));const bank=accounts.docs.find(d=>d.data().name==='UI Bank');
  const now=new Date();now.setHours(0,0,0,0);
  for(let i=0;i<18;i++)await addCloudTransaction(uid,{type:'EXPENSE',amountMinor:1000,sourceAccountId:bank.id,category:i%2?'Groceries':'Food',subcategory:'UI check',paymentModeId:'upi',note:`UI expense ${i}`,date:now.toISOString(),scope:'personal'});
 },uid);
 for(const name of ['Home','Activity','Accounts','Analytics','Scheduled']){await tab(name);await controls();}
 console.log('PASS Brave: shared Sync, Settings and profile visible on all five main tabs.');
 await tab('Activity');await page.getByRole('button',{name:'Expenses',exact:true}).click();await page.getByLabel('Search transactions',{exact:true}).fill('UI expense');
 await page.evaluate(()=>window.scrollTo(0,500));await expect.poll(()=>page.evaluate(()=>scrollY)).toBeGreaterThan(400);
  let position=await page.evaluate(()=>scrollY);
 await tab('Accounts');await tab('Activity');await expect(page.getByLabel('Search transactions',{exact:true})).toHaveValue('UI expense');await expect(page.getByRole('button',{name:'Expenses',exact:true})).toHaveAttribute('aria-pressed','true');
 await expect.poll(()=>page.evaluate(()=>scrollY)).toBe(position);
 // Native Brave may align a sticky button by a few scaled pixels before pointerdown.
 // The sheet must restore the position at activation, not before that alignment.
 await page.evaluate(()=>window.addEventListener('pointerdown',()=>{window.__profileOrigin=scrollY;},{once:true,capture:true}));
 await header.getByRole('button',{name:'User menu',exact:true}).click();await expect(page.getByRole('dialog',{name:'Your account',exact:true})).toBeVisible();
 const profileOrigin=await page.evaluate(()=>window.__profileOrigin);assert(Math.abs(profileOrigin-position)<24);position=profileOrigin;
 await page.getByRole('button',{name:'Close account menu',exact:true}).click();await expect.poll(()=>page.evaluate(()=>scrollY)).toBe(position);
 await header.getByRole('button',{name:'Settings',exact:true}).click();await expect(shell).toHaveClass(/view-settings/);await controls();await page.getByRole('button',{name:'Back to Activity',exact:true}).click();await expect.poll(()=>page.evaluate(()=>scrollY)).toBe(position);
 console.log('PASS Brave: tab filters/scroll survive tab switching, profile dismissal and Settings return.');
 await tab('Activity');await expect.poll(()=>page.evaluate(()=>scrollY)).toBe(0);
 await page.locator('.ledger-add').click();await expect(active().locator('.adding-transaction')).toBeVisible();await controls();
 await page.getByLabel('Transaction amount',{exact:true}).fill('25');await page.getByLabel('Note or merchant',{exact:true}).fill('UI saved expense');
 await page.getByRole('combobox',{name:'Source account',exact:true}).click();await page.getByRole('option',{name:'UI Bank',exact:true}).click();
 await header.getByRole('button',{name:'Settings',exact:true}).click();await page.getByRole('button',{name:'Back to Add transaction',exact:true}).click();
 await expect(page.getByLabel('Transaction amount',{exact:true})).toHaveValue('25');await expect(page.getByLabel('Note or merchant',{exact:true})).toHaveValue('UI saved expense');
 await page.getByRole('button',{name:'Save expense',exact:true}).click();await expect(shell).toHaveClass(/view-transactions/);await expect(page.getByLabel('Search transactions',{exact:true})).toHaveValue('UI expense');
 await page.getByLabel('Search transactions',{exact:true}).fill('UI saved');await expect(active().locator('.ledger-mobile-list button').filter({hasText:'UI saved expense'})).toHaveCount(1);
 await active().locator('.ledger-mobile-list button').filter({hasText:'UI saved expense'}).click();await controls();await page.getByLabel('Note or merchant',{exact:true}).fill('UI saved edited');await page.getByRole('button',{name:'Save changes',exact:true}).click();
 await expect(active().locator('.ledger-mobile-list button').filter({hasText:'UI saved edited'})).toBeVisible();
 console.log('PASS Brave: nested Settings preserves draft; transaction create/edit persists and returns to Activity with filters intact.');
 await tab('Home');await page.getByRole('button',{name:'View budget analysis',exact:true}).click();await expect(page.locator('#analytics-budget')).toBeFocused();await page.getByRole('button',{name:'Back to Home',exact:true}).click();await expect(shell).toHaveClass(/view-home/);
 await page.getByRole('button',{name:'View spending breakdown',exact:true}).click();await expect(page.locator('#analytics-breakdown')).toBeFocused();await tab('Analytics');await expect(page.getByRole('button',{name:'Back to Home',exact:true})).toHaveCount(0);
 await tab('Accounts');await page.getByRole('button',{name:'Add account',exact:true}).click();await controls();await header.getByRole('button',{name:'Settings',exact:true}).click();await page.getByRole('button',{name:'Back to Accounts',exact:true}).click();await expect(active().locator('.account-detail')).toBeVisible();await page.getByRole('button',{name:'Cancel',exact:true}).click();
 await tab('Scheduled');await active().locator('.schedule-title-row .primary-button').click();await controls();await page.getByRole('button',{name:'Cancel',exact:true}).click();await expect(active().locator('.scheduled-screen')).toBeVisible();
 await header.getByRole('button',{name:'Sync now',exact:true}).click();await expect(header.getByRole('button',{name:'Sync now',exact:true})).toBeEnabled();await expect(header.locator('.mobile-header-status')).toContainText('Synced');
 await header.getByRole('button',{name:'User menu',exact:true}).click();await page.getByRole('button',{name:'Privacy mode',exact:true}).click();await expect(page.getByRole('button',{name:'Privacy mode',exact:true})).toHaveAttribute('aria-pressed','true');await page.getByRole('button',{name:'Privacy mode',exact:true}).click();await page.getByRole('button',{name:'Close account menu',exact:true}).click();
 console.log('PASS Brave: analytics caller return, account/schedule task return, Sync and profile privacy controls.');
 for(const width of [320,393,430,834,1280]){
  await page.setViewportSize({width,height:900});await tab('Home');
  if(width<=1023)await controls();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 await page.setViewportSize({width:393,height:852});await tab('Home');await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:'.local/mobile-navigation-checks/brave-home.png',fullPage:true});
 await header.getByRole('button',{name:'User menu',exact:true}).click();await page.screenshot({path:'.local/mobile-navigation-checks/brave-profile.png'});await page.getByRole('button',{name:'Close account menu',exact:true}).click();
 assert.deepEqual(errors,[]);
 console.log('PASS Brave E2E complete: responsive 320–1280px, no runtime errors, isolated demo-meowntracker-rules project only.');
 await writeFile('.local/mobile-navigation-checks/result.json',JSON.stringify({browser:'Brave',passed:true,url:'http://127.0.0.1:5197',project:'demo-meowntracker-rules'}));
 if(process.env.KEEP_BROWSER_OPEN==='1'){
  console.log('Browser ready for visual review.');
  while(true){try{await access('.local/mobile-navigation-checks/close-browser');break}catch{}await delay(500);}
 }
}finally{await browser?.close();await server.close();}
