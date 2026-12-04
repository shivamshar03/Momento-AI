import type { Memory } from "./memory";
import { journalCalendar } from "./journal";

/** Group loaded reminders by their due date in the current device time zone. */
export function reminderCalendar(items: Memory[], month: string) {
  const calendar = journalCalendar(month), groups = new Map<string, Memory[]>();
  for (const item of items) {
    if (item.kind !== "Reminder" || !item.due) continue;
    const date = new Date(item.due); if (!Number.isFinite(date.valueOf())) continue;
    const day = `${String(date.getFullYear()).padStart(4, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    if (!day.startsWith(`${month}-`)) continue;
    const group = groups.get(day) || []; group.push(item); groups.set(day, group);
  }
  for (const group of groups.values()) group.sort((a, b) => (a.due || "").localeCompare(b.due || "") || a.id.localeCompare(b.id));
  return { ...calendar, groups };
}
