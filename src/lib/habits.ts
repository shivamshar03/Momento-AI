import { z } from "zod";
import { calendarDate } from "./calendar-date";
export const habitInput = z.object({ title: z.string().trim().min(1).max(150), notes: z.string().trim().max(2000), archived: z.boolean(), schedule_mask: z.number().int().min(1).max(127).optional() }).strict();
export type HabitInput = z.infer<typeof habitInput>;
export type Habit = HabitInput & { id: string; created: string; updated: string; checked: boolean };

/** PostgreSQL calendar dates start at year 0001; days are interpreted without a time zone. */
export const habitDay = calendarDate;
export function streakWindow(day: string) {
  habitDay.parse(day); const date = new Date(`${day}T00:00:00.000Z`); date.setUTCDate(date.getUTCDate() - 364);
  return { start: date.getUTCFullYear() < 1 ? "0001-01-01" : date.toISOString().slice(0, 10), end: day };
}
export function habitStreak(days: string[], day: string) {
  const { start } = streakWindow(day), seen = new Set(days), date = new Date(`${day}T00:00:00.000Z`); let count = 0;
  while (count < 365 && date.getUTCFullYear() >= 1) {
    const value = date.toISOString().slice(0, 10); if (value < start || !seen.has(value)) break;
    count++; date.setUTCDate(date.getUTCDate() - 1);
  }
  return { count, atLeast: count === 365 };
}

/** Most recent 30 dates through the selected day, with no assumptions about earlier history. */
export function habitHistory(days: string[], day: string) {
  habitDay.parse(day); const seen = new Set(days), date = new Date(`${day}T00:00:00.000Z`), result: { day: string; checked: boolean }[] = [];
  while (result.length < 30 && date.getUTCFullYear() >= 1) {
    const value = date.toISOString().slice(0, 10); result.push({ day: value, checked: seen.has(value) }); date.setUTCDate(date.getUTCDate() - 1);
  }
  return result;
}
export function historyWindow(day: string) {
  const rows = habitHistory([], day); return { start: rows[rows.length - 1].day, end: day };
}

/** Bit 0 is Sunday and bit 6 is Saturday; the date remains a calendar date. */
export function habitScheduled(mask: number, day: string) {
  habitDay.parse(day); if (!Number.isInteger(mask) || mask < 1 || mask > 127) throw new Error("Invalid habit schedule.");
  return Boolean(mask & (1 << new Date(`${day}T00:00:00.000Z`).getUTCDay()));
}
/** Apply the current schedule retrospectively over at most 365 calendar dates. */
export function habitScheduledStreak(days: string[], day: string, mask: number) {
  habitDay.parse(day); if (!Number.isInteger(mask) || mask < 1 || mask > 127) throw new Error("Invalid habit schedule.");
  const seen = new Set(days), date = new Date(`${day}T00:00:00.000Z`); let count = 0, examined = 0;
  while (examined < 365 && date.getUTCFullYear() >= 1) {
    const value = date.toISOString().slice(0, 10);
    if (mask & (1 << date.getUTCDay())) { if (!seen.has(value)) return { count, atLeast: false }; count++; }
    examined++; date.setUTCDate(date.getUTCDate() - 1);
  }
  return { count, atLeast: examined === 365 };
}
/** Count scheduled dates in a supplied window using the current schedule. */
export function habitWindowProgress(rows: { day: string; checked: boolean }[], mask: number) {
  let scheduled = 0, completed = 0;
  for (const row of rows) if (habitScheduled(mask, row.day)) { scheduled++; if (row.checked) completed++; }
  return { scheduled, completed, percent: scheduled ? Math.floor(completed * 100 / scheduled) : 0 };
}
/** Prepare the next scheduled local 9 AM reminder for explicit review. */
export function habitReminder(habit: Pick<Habit, "title" | "archived" | "schedule_mask">, now = new Date()) {
  const mask = habit.schedule_mask ?? 127;
  if (habit.archived || !habit.title.trim() || !Number.isFinite(now.getTime()) || !Number.isInteger(mask) || mask < 1 || mask > 127) return null;
  const due = new Date(now); due.setHours(9, 0, 0, 0);
  for (let i = 0; i <= 7; i++) {
    if (due > now && (mask & (1 << due.getDay()))) return { title: `Habit: ${habit.title.trim()}`.slice(0, 150), kind: "Reminder" as const, collection: "Personal" as const, content: "One-time habit reminder. Review the date and time before saving.", url: "", due: due.toISOString(), done: false, pinned: false };
    due.setDate(due.getDate() + 1); due.setHours(9, 0, 0, 0);
  }
  return null;
}
/** Month boundaries are calendar dates, not instants in the user's time zone. */
export { journalCalendar as habitCalendar } from "./journal";
