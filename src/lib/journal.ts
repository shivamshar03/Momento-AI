import { z } from "zod";
import { calendarDate } from "./calendar-date";
export const journalInput = z.object({ title: z.string().trim().min(1).max(150), entry_date: calendarDate, content: z.string().trim().min(1).max(20000), mood: z.enum(["", "great", "good", "neutral", "low", "difficult"]) }).strict();
export type JournalInput = z.infer<typeof journalInput>;
export type JournalEntry = JournalInput & { id: string; created: string; updated: string };
