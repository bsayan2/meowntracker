import type { Schedule } from "../../shared/models/schedule";

export function orderSchedules(items: Schedule[]): Schedule[] {
  // Legacy entries lack creation times; keep them first in a stable order.
  return [...items].sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
