import { z } from "zod";
export const historyInput = z.object({
  title: z.string().trim().min(1).max(150),
  question: z.string().trim().min(1).max(600),
  answer: z.string().trim().min(1).max(24000),
  source_ids: z.array(z.string().uuid()).max(20),
});
export type HistoryInput = z.infer<typeof historyInput>;
export type HistoryEntry = HistoryInput & { id: string; created: string; updated: string };
export const historyTitle = z.string().trim().min(1).max(150);
