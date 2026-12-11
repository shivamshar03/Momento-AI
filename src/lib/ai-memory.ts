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
/** Snapshot precisely the editable fields for stale-write checks. */
export function aiMemorySnapshot(value: AiMemoryInput): AiMemoryInput { return aiMemoryInput.parse({ title:value.title,content:value.content,category:value.category,provenance:value.provenance,confidence:value.confidence,importance:value.importance,include_in_ai:value.include_in_ai }); }
export function sameAiMemorySnapshot(left: AiMemoryInput, right: AiMemoryInput) { const a=aiMemorySnapshot(left), b=aiMemorySnapshot(right); return (Object.keys(a) as (keyof AiMemoryInput)[]).every((key) => a[key] === b[key]); }

/** Find relevant approved memory candidates without sending unrelated records. */
export function selectRelevantAiMemories<T extends { title: string; content: string; category: string }>(items: T[], question: string, brief = false): T[] {
  if (brief) return items.slice(0, 10);
  const common = new Set(["the", "and", "what", "where", "when", "have", "about", "does", "with", "from", "that", "this", "your", "which"]);
  const words = (question.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter((word) => word.length >= 3 && !common.has(word));
  return items.filter((item) => { const text = `${item.title} ${item.content} ${item.category}`.toLowerCase(); return words.some((word) => text.includes(word)); }).slice(0, 10);
}

/** Heuristic warnings are not a substitute for reviewing the complete memory. */
export function sensitiveMemoryWarnings(value: Pick<AiMemoryInput, "title" | "content" | "category" | "provenance">): string[] {
  const text = [value.title, value.content, value.category, value.provenance].join(" ");
  const checks: [string, RegExp][] = [
    ["credential", /\b(password|passcode|api[ _-]?key|secret[ _-]?key|access[ _-]?token|recovery phrase)\b/i],
    ["financial or identity information", /\b(credit card|debit card|bank account|aadhaar|aadhar|social security|passport number|pan number)\b/i],
    ["health information", /\b(diagnosis|medical record|prescription|medical condition)\b/i],
  ];
  return checks.filter(([, pattern]) => pattern.test(text)).map(([label]) => label);
}
export const aiMemoryRequest = aiMemoryInput.extend({ sensitive_acknowledged: z.boolean().default(false) }).superRefine((value, context) => {
  if (value.include_in_ai && sensitiveMemoryWarnings(value).length && !value.sensitive_acknowledged)
    context.addIssue({ code: "custom", path: ["sensitive_acknowledged"], message: "Review the sensitive-information warning before approving this memory for AI." });
});

/** Surface exact duplicates and same-title differences without deciding which is true. */
export function findMemoryConflicts<T extends { id: string; title: string; content: string }>(candidate: { title: string; content: string }, existing: T[], excludeId?: string) {
  const normalize = (value: string) => value.normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase();
  const title = normalize(candidate.title), content = normalize(candidate.content);
  if (!title || !content) return { duplicates: [] as T[], possibleConflicts: [] as T[] };
  const others = existing.filter((item) => item.id !== excludeId);
  return {
    duplicates: others.filter((item) => normalize(item.content) === content),
    possibleConflicts: others.filter((item) => normalize(item.title) === title && normalize(item.content) !== content),
  };
}

/** Treat model output as unverified and never allow it to grant provider consent. */
export const memorySuggestionOutput = z.object({ title: z.string().trim().min(1).max(150), content: z.string().trim().min(1).max(4000), category: z.string().trim().min(1).max(80), importance: z.number().int().min(1).max(5) });
export function prepareMemorySuggestion(value: unknown): AiMemoryInput {
  const parsed = memorySuggestionOutput.parse(value);
  return { ...parsed, provenance: "AI suggestion from text supplied by me", confidence: "inferred", include_in_ai: false };
}
export type AiMemoryVersion = AiMemoryInput & { id: string; changed_at: string };
/** A historical copy is a new, unapproved draft and never changes the source. */
export function copyAiMemoryVersion(version: AiMemoryVersion): AiMemoryInput {
  const { id: _id, changed_at: _changedAt, ...content } = version; void _id; void _changedAt;
  return aiMemoryInput.parse({ ...content, include_in_ai: false });
}

/** Rank approved candidates by cosine similarity; vectors are never persisted here. */
export function rankSemanticAiMemories<T>(query: number[], candidates: { item: T; vector: number[] }[]) {
  const norm = (vector: number[]) => Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));
  const queryNorm = norm(query);
  if (!queryNorm || !Number.isFinite(queryNorm)) return [];
  return candidates.flatMap(({ item, vector }) => {
    if (vector.length !== query.length) return [];
    const denominator = queryNorm * norm(vector);
    if (!denominator || !Number.isFinite(denominator)) return [];
    const score = vector.reduce((sum, value, index) => sum + value * query[index], 0) / denominator;
    return Number.isFinite(score) && score >= 0.3 ? [{ item, score }] : [];
  }).sort((a, b) => b.score - a.score).slice(0, 3).map(({ item }) => item);
}
