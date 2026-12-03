import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
const searchInput = z.object({ query: z.string().trim().min(1).max(120), page: z.number().int().min(0).max(10000) }).strict();
export function POST(req: Request) { return handle(async () => {
  protectMutation(req); const { client } = await identity(req), { query, page } = searchInput.parse(await req.json());
  const { data, error } = await client.rpc("memento_search_journal", { p_query: query, p_offset: page * 25, p_limit: 26 });
  if (error) throw new HttpError(503, "Journal search is unavailable. Check database setup."); return { items: data.slice(0,25), nextPage: data.length > 25 ? page + 1 : null };
}, req); }
