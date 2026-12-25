import { describe, expect, it } from "vitest";
import { orderSchedules } from "./scheduleOrder";
import type { Schedule } from "../../shared/models/schedule";

const schedule = (id: string, createdAt?: number): Schedule => ({
  id, createdAt, name: id, type: "EXPENSE", amountMinor: 100,
  sourceAccountId: "bank", scope: "personal", frequency: "monthly",
  startDate: "2026-01-01", nextDueDate: "2026-01-01", active: true, timeZone: "Asia/Kolkata",
});

describe("schedule addition order", () => {
  it("orders oldest first regardless of due date, edits or pause status", () => {
    const items = [schedule("new", 200), { ...schedule("old", 100), nextDueDate: "2027-12-01", active: false }];
    expect(orderSchedules(items).map(item => item.id)).toEqual(["old", "new"]);
    expect(items[0].id).toBe("new");
    expect(orderSchedules(items.map(item => ({ ...item, name: "Renamed", amountMinor: 500 }))).map(item => item.id)).toEqual(["old", "new"]);
  });
  it("keeps legacy schedules visible and timestamp ties stable", () => {
    const items = [schedule("z", 100), schedule("legacy-b"), schedule("a", 100), schedule("legacy-a")];
    const ids = ["legacy-a", "legacy-b", "a", "z"];
    expect(orderSchedules(items).map(item => item.id)).toEqual(ids);
    expect(orderSchedules([...items].reverse()).map(item => item.id)).toEqual(ids);
  });
});
