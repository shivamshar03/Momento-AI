import { z } from "zod";
export const aiMemoryInput = z.object({
  title: z.string().trim().min(1).max(150),
  content: z.string().trim().min(1).max(4000),
  category: z.string().trim().min(1).max(80),
  provenance: z.string().trim().min(1).max(500),
  confidence: z.enum(["verified", "inferred", "uncertain"]),
  importance: z.number().int().min(1).max(5),
  include_in_ai: z.boolean(),
});
export type AiMemoryInput = z.infer<typeof aiMemoryInput>;
export type AiMemory = AiMemoryInput & { id: string; created: string; updated: string };

/** Find relevant approved memory candidates without sending unrelated records. */
export function selectRelevantAiMemories<T extends { title: string; content: string; category: string }>(items: T[], question: string, brief = false): T[] {
  if (brief) return items.slice(0, 10);
  const common = new Set(["the", "and", "what", "where", "when", "have", "about", "does", "with", "from", "that", "this", "your", "which"]);
  const words = (question.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter((word) => word.length >= 3 && !common.has(word));
  return items.filter((item) => { const text = `${item.title} ${item.content} ${item.category}`.toLowerCase(); return words.some((word) => text.includes(word)); }).slice(0, 10);
}
