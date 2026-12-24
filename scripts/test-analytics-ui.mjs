import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { createServer } from "vite";
import { chromium, expect } from "@playwright/test";
const server = await createServer({ devtools: false, server: { host: "127.0.0.1", port: 5196, strictPort: true }, plugins: [{
  name: "analytics-memory-fixture", enforce: "pre",
  load(id) {
    const path = id.split("?")[0].replaceAll("\\", "/");
    if (path.endsWith("/src/main.tsx")) return `
      import React from 'react'; import {createRoot} from 'react-dom/client';
      import {AnalyticsScreen} from '/src/features/analytics/AnalyticsScreen';
      import {initialPrefs} from '/src/shared/models/preferences'; import {ThemeProvider} from '@mui/material/styles'; import {theme} from '/src/shared/ui/theme';
      import '/src/styles/index.css'; import '/src/styles/responsive.css'; import '/src/styles/design-system.css'; import '/src/features/analytics/analytics.css';
      createRoot(document.getElementById('root')).render(<ThemeProvider theme={theme}><main style={{maxWidth:1200,padding:20,margin:'auto'}}><AnalyticsScreen prefs={{...initialPrefs,budget:50000}} onSelectTransaction={t => document.getElementById('selected').textContent=t.id}/></main></ThemeProvider>);
      const selected=document.createElement('p');selected.id='selected';selected.hidden=true;document.body.append(selected);
    `;
    if (path.endsWith("/src/shared/finance/FinanceProvider.tsx")) return `
      export function useFinance() {return { accounts:[{id:'bank',name:'Test bank',type:'bank',currentBalanceMinor:100000,paymentModes:[{id:'upi',name:'UPI'}]},{id:'invest',name:'Investments',type:'investment',currentBalanceMinor:21800000,paymentModes:[]}], transactions:[
      {id:'partial',type:'EXPENSE',amountMinor:10000,eventAmount:2500,eventId:'trip',category:'Food',subcategory:'Lunch',note:'Partial meal',sourceAccountId:'bank',paymentModeId:'upi',date:'2026-03-04T12:00:00',scope:'personal'},
      {id:'full',type:'EXPENSE',amountMinor:5000,eventId:'trip',category:'Travel',note:'Full fare',sourceAccountId:'bank',date:'2026-04-04T12:00:00',scope:'family'},
      {id:'salary',type:'INCOME',amountMinor:12000000,category:'Salary',note:'Salary',destinationAccountId:'bank',date:new Date().toISOString(),scope:'personal'},
      {id:'deposit',type:'TRANSFER',amountMinor:2000000,sourceAccountId:'bank',destinationAccountId:'invest',note:'Investing',date:new Date().toISOString(),scope:'personal'},
      {id:'withdraw',type:'TRANSFER',amountMinor:500000,sourceAccountId:'invest',destinationAccountId:'bank',note:'Withdrawal',date:new Date().toISOString(),scope:'personal'},
      ...[['Housing & Bills',1800000],['Groceries',650000],['Food',500000],['Transport',300000],['Shopping',250000],['Health & Pets',200000],['Leisure',145000]].map(([category,amountMinor],index)=>({id:'spending-'+index,type:'EXPENSE',amountMinor,category,note:category+' expense',sourceAccountId:'bank',paymentModeId:'upi',date:new Date(new Date().getFullYear(),new Date().getMonth(),index+3,12).toISOString(),scope:index%2?'family':'personal'})),
      {id:'previous-food',type:'EXPENSE',amountMinor:800000,category:'Food',note:'Previous month meal',sourceAccountId:'bank',date:new Date(new Date().getFullYear(),new Date().getMonth()-1,4,12).toISOString(),scope:'personal'},
      {id:'adjust',type:'INCOME',amountMinor:100000,category:'Balance adjustment',note:'Balance adjustment',destinationAccountId:'invest',date:new Date().toISOString(),scope:'personal'}] }; }
    `;
    if (path.endsWith("/src/shared/finance/useSpendingEvents.ts")) return `export function useSpendingEvents(){return {ready:true,error:'',events:[{id:'trip',name:'Test trip',icon:'',status:'closed'}]};}`;
  }
}] });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined, headless:true });
  const page = await browser.newPage({ viewport:{width:1280,height:950} });
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:5196');
  await page.getByRole('combobox',{name:'Event summary',exact:true}).click();
  await page.getByRole('option',{name:'Test trip (closed)',exact:true}).click();
  await expect(page.getByRole('combobox',{name:'Date range',exact:true})).toHaveText('Full history');
  await expect(page.locator('.analytics-kpis')).toContainText('₹75');
  await expect(page.locator('.analytics-kpis')).toContainText('2');
  await mkdir('.local/analytics-ui-checks',{recursive:true});
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await page.locator('.analytics-report-heading h2').click();
  await page.getByRole('button',{name:'About these numbers',exact:true}).click();
  await expect(page.getByRole('dialog')).toContainText('Only the amount assigned to this event');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.locator('.analytics-report-heading h2').click();
  await page.screenshot({path:'.local/analytics-ui-checks/event-desktop.png',fullPage:true});
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:'.local/analytics-ui-checks/event-mobile.png',fullPage:true});
  await page.setViewportSize({width:1280,height:950});
  await page.getByRole('button',{name:/Food.*33.3%/}).click();
  await expect(page.locator('#analytics-transactions')).toContainText('1 entry');
  await page.locator('.analytics-transaction').click();
  await expect(page.locator('#selected')).toHaveText('partial');
  await page.getByRole('button',{name:'Show all in this report',exact:true}).click();
  await page.getByRole('button',{name:'Account',exact:true}).click();
  await expect(page.getByRole('button',{name:/Test bank/})).toBeVisible();
  await page.getByRole('button',{name:'Category',exact:true}).click();
  await page.getByRole('button',{name:'Filters',exact:true}).click();
  await expect(page.getByRole('combobox',{name:'Analytics account',exact:true})).toBeVisible();
  await page.getByRole('combobox',{name:'Analytics tag',exact:true}).click();
  await page.getByRole('option',{name:'Personal',exact:true}).click();
  await expect(page.locator('.analytics-kpis')).toContainText('₹25');
  await page.getByRole('button',{name:'Clear filters',exact:true}).click();
  await expect(page.locator('.analytics-kpis')).toContainText('₹75');
  await page.getByRole('combobox',{name:'Date range',exact:true}).click();
  await page.getByRole('option',{name:'Custom range',exact:true}).click();
  await page.getByLabel('Start date',{exact:true}).fill('2026-03-01');
  await page.getByLabel('End date',{exact:true}).fill('2026-03-31');
  await expect(page.locator('.analytics-kpis')).toContainText('₹25');
  await mkdir('.local/analytics-ui-checks',{recursive:true});
  await page.screenshot({path:'.local/analytics-ui-checks/desktop.png',fullPage:true});
  await page.setViewportSize({width:390,height:844});
  await expect(page.locator('.analytics-budget')).toHaveCount(0);
  await expect(page.getByRole('combobox',{name:'Event summary',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Payment mode',exact:true})).toBeVisible();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Mobile horizontal overflow');
  await page.screenshot({path:'.local/analytics-ui-checks/mobile.png',fullPage:true});
  await page.getByRole('button',{name:'Day',exact:true}).click();
  await expect(page.getByRole('button',{name:'Next chart periods',exact:true})).toBeEnabled();
  const periodsBefore = await page.locator('.analytics-chart-pagination').textContent();
  await page.getByRole('button',{name:'Next chart periods',exact:true}).click();
  assert.notEqual(await page.locator('.analytics-chart-pagination').textContent(),periodsBefore);
  await page.getByRole('button',{name:'About',exact:true}).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button',{name:'Close about these numbers',exact:true}).click();
  await page.getByRole('combobox',{name:'Event summary',exact:true}).click();
  await page.getByRole('option',{name:'All activity',exact:true}).click();
  await expect(page.locator('.analytics-net')).toBeVisible();
  await expect(page.locator('.analytics-investments')).toBeVisible();
  await expect(page.locator('.analytics-budget')).toBeVisible();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Overview mobile horizontal overflow');
  await expect(page.locator('.analytics-income')).toContainText('₹1,20,000');
  await expect(page.locator('.analytics-investments')).toContainText('₹15,000');
  await expect(page.locator('.analytics-expense')).toContainText('₹38,450');
  await expect(page.locator('.analytics-net')).toContainText('₹81,550');
  await page.getByRole('button',{name:'Show all (7)',exact:true}).click();
  await expect(page.locator('.analytics-breakdown-row')).toHaveCount(7);
  await page.getByRole('button',{name:'Show top 5',exact:true}).click();
  await expect(page.locator('.analytics-breakdown-row')).toHaveCount(5);
  await page.locator('.analytics-budget summary').click();
  await expect(page.locator('.analytics-budget-details')).toBeVisible();
  await page.locator('.analytics-budget summary').click();
  await page.getByRole('button',{name:'Filters',exact:true}).click();
  await page.screenshot({path:'.local/analytics-ui-checks/overview-mobile.png',fullPage:true});
  await page.setViewportSize({width:1440,height:1000});
  await page.screenshot({path:'.local/analytics-ui-checks/overview-desktop.png',fullPage:true});
  await page.locator('.analytics-chart-card .recharts-bar-rectangle').first().click();
  await expect(page.getByRole('button',{name:'Show all in this report',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Show all in this report',exact:true}).click();
  await page.getByRole('button',{name:'About these numbers',exact:true}).click();
  await expect(page.getByRole('dialog')).toContainText('Net adjustments in this selection');
  await page.keyboard.press('Escape');
  await page.setViewportSize({width:320,height:780});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Narrow mobile horizontal overflow');
  await page.getByRole('combobox',{name:'Date range',exact:true}).click();
  await page.getByRole('option',{name:'Custom range',exact:true}).click();
  await page.getByLabel('Start date',{exact:true}).fill('2026-04-02');
  await page.getByLabel('End date',{exact:true}).fill('2026-04-01');
  await expect(page.getByRole('alert')).toContainText('Choose valid dates');
  await expect(page.getByRole('heading',{name:'No activity in this selection',exact:true})).toBeVisible();
  assert.deepEqual(errors,[]);
  console.log('PASS desktop/mobile overview and event reports: partial allocations, filters, breakdowns, detail callback, dialogs, budget expansion, chart pagination, invalid dates, and 320px overflow.');
} finally {await browser?.close();await server.close();}
