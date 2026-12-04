import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { journalMood, journalTag } from "@/lib/journal";
import { handle, protectMutation } from "@/lib/server/http";
const searchInput = z.object({ query: z.string().trim().max(120), mood: journalMood.default(""), tag: z.union([z.literal(""), journalTag]).default(""), page: z.number().int().min(0).max(10000) }).strict();
export function POST(req: Request) { return handle(async () => {
  protectMutation(req); const { client } = await identity(req), { query, mood, tag, page } = searchInput.parse(await req.json());
  if (!query && !mood && !tag) throw new HttpError(400, "Enter search text, a tag, or select a mood.");
  const { data, error } = tag ? await client.rpc("memento_search_journal_tags", { p_query: query, p_mood: mood, p_tag: tag, p_offset: page * 25, p_limit: 26 }) : mood ? await client.rpc("memento_filter_journal", { p_query: query, p_mood: mood, p_offset: page * 25, p_limit: 26 }) : await client.rpc("memento_search_journal", { p_query: query, p_offset: page * 25, p_limit: 26 });
  if (error) throw new HttpError(503, "Journal search is unavailable. Check database setup."); return { items: data.slice(0,25), nextPage: data.length > 25 ? page + 1 : null };
}, req); }
