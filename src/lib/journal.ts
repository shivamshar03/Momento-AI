import { z } from "zod";
import { calendarDate } from "./calendar-date";
import { monthBounds } from "./finance";
export const journalMood = z.enum(["", "great", "good", "neutral", "low", "difficult"]);
export const journalInput = z.object({ title: z.string().trim().min(1).max(150), entry_date: calendarDate, content: z.string().trim().min(1).max(20000), mood: journalMood }).strict();
export type JournalInput = z.infer<typeof journalInput>;
export type JournalEntry = JournalInput & { id: string; created: string; updated: string };
/** Calendar dates and weekday offset using UTC arithmetic, without local time conversion. */
export function journalCalendar(month: string) {
  const { start, end } = monthBounds(month), first = new Date(`${start}T00:00:00.000Z`), after = new Date(`${end}T00:00:00.000Z`), days = Math.round((after.getTime() - first.getTime()) / 86400000);
  return { weekday: first.getUTCDay(), days: Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`) };
}
export type JournalDayCount = { day: string; entry_count: number };
export function journalCalendarCounts(entries: JournalEntry[], month: string): JournalDayCount[] {
  const { start, end } = monthBounds(month), counts = new Map<string, number>();
  for (const entry of entries) if (entry.entry_date >= start && entry.entry_date < end) counts.set(entry.entry_date, (counts.get(entry.entry_date) || 0) + 1);
  return Array.from(counts.entries()).map(([day, entry_count]) => ({ day, entry_count })).sort((a, b) => a.day.localeCompare(b.day));
}
export const journalTag = z.string().trim().min(1).max(40);
export const journalTagInput = z.object({ label: journalTag }).strict();
export type JournalTag = { entry_id: string; label: string; created: string };

export const journalTitleSearchInput = z.object({ query: z.string().trim().min(1).max(120), page: z.number().int().min(0).max(10000) }).strict();
export type JournalSearchSummary = Pick<JournalEntry, "id" | "title" | "entry_date">;
