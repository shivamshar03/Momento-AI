import { z } from "zod";
export const journalInput = z.object({ title: z.string().trim().min(1).max(150), entry_date: z.iso.date(), content: z.string().trim().min(1).max(20000), mood: z.enum(["", "great", "good", "neutral", "low", "difficult"]) }).strict();
export type JournalInput = z.infer<typeof journalInput>;
export type JournalEntry = JournalInput & { id: string; created: string; updated: string };
