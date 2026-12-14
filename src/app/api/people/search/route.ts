import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { conversationSearchPattern } from "@/lib/conversations";
const input = z.object({ query: z.string().trim().min(1).max(120), page: z.number().int().min(0).max(10000) }).strict();
export function POST(req: Request) { return handle(async () => {
  protectMutation(req);
  const { user, client } = await identity(req), { query, page } = input.parse(await req.json());
  const { data, error } = await client.from("people").select("id,name,relationship").eq("owner", user.id).ilike("name", conversationSearchPattern(query)).order("updated", { ascending: false }).order("id", { ascending: true }).range(page * 20, page * 20 + 20);
  if (error) throw new HttpError(503, "People search is unavailable. Check workspace setup.");
  return { items: data.slice(0, 20), nextPage: data.length > 20 ? page + 1 : null };
}, req); }
