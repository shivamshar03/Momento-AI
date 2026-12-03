import { z } from "zod";
import { calendarDate } from "./calendar-date";
export const habitInput = z.object({ title: z.string().trim().min(1).max(150), notes: z.string().trim().max(2000), archived: z.boolean() }).strict();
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
