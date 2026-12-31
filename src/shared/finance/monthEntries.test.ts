import { expect, it } from "vitest";
import { groupDays, monthEntries } from "./monthEntries";
import type { Transaction } from "../models/finance";

const entry = (date:string): Transaction => ({
  id:date, date, type:"EXPENSE", amountMinor:100, sourceAccountId:"cash", note:"", scope:"personal"
});

it("uses local calendar boundaries across years and preserves same-day order",()=>{
  const first = entry(new Date(2027,0,1,0,1).toISOString());
  const last = entry(new Date(2026,11,31,23,59).toISOString());
  const later = entry("2027-01-01");
  const rows = monthEntries([later,first,last],new Date(2027,0,2));
  expect(groupDays(rows)).toEqual({"2027-01-01":[later,first]});
});
