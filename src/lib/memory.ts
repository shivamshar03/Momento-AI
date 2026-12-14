import { z } from "zod";

export const collections = ["Work", "Personal", "Ideas", "Learning"] as const;
export const kinds = ["Note", "Link", "File", "Item", "Reminder"] as const;
function isWebLink(value: string) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && Boolean(url.hostname);
  } catch {
    return false;
  }
}
export const inputSchema = z
  .object({
    title: z.string().trim().min(1, "Add a title").max(150),
    kind: z.enum(kinds),
    collection: z.enum(collections),
    content: z.string().trim().max(24000),
    url: z.string().max(2048).default(""),
    due: z.string().datetime().nullable().default(null),
    done: z.boolean().default(false),
    pinned: z.boolean().default(false),
  })
  .superRefine((v, ctx) => {
    if (v.kind === "Link" && !isWebLink(v.url))
      ctx.addIssue({
        code: "custom",
        path: ["url"],
        message: "Enter an http or https link",
      });
    if (v.kind === "Reminder" && !v.due)
      ctx.addIssue({
        code: "custom",
        path: ["due"],
        message: "Choose a date and time",
      });
  });
export type Input = z.infer<typeof inputSchema>;
export type Kind = Input["kind"];
export type Collection = Input["collection"];
export type Memory = Input & {
  id: string;
  created: string;
  updated: string;
  filename: string | null;
};
export type AiUpdateProposal = { id: string; title: string; updated: string; draft: Input };
export const searchSchema = z.object({
  question: z.string().trim().min(1).max(600),
});
export const searchRequestSchema = searchSchema.extend({ kind: z.enum(kinds).optional(), collection: z.enum(collections).optional() });
export const pagedSearchRequestSchema = searchRequestSchema.extend({ page: z.number().int().min(0).max(10000), semantic: z.boolean().default(false) }).strict();
const skip = new Set(
  "a an the i my me you to in is are what where was did of for about and it do put saved find have can tell left keep show".split(
    " ",
  ),
);
export function searchMemories(items: Memory[], query: string) {
  const words =
    query
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu)
      ?.filter((w) => !skip.has(w)) ?? [];
  if (!query.trim()) return items;
  return items
    .map((item) => {
      const text = [
        item.title,
        item.content,
        item.collection,
        item.kind,
        item.url,
        item.filename,
      ]
        .join(" ")
        .toLowerCase();
      const score = words.reduce(
        (n, w) =>
          n +
          (text.includes(w) ? 1 : 0) +
          (item.title.toLowerCase().includes(w) ? 2 : 0),
        0,
      );
      return { item, score };
    })
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((row) => row.item);
}
export const fileLimit = 4 * 1024 * 1024;
