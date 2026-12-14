import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { journalTitleSearchInput } from "@/lib/journal";
import { conversationSearchPattern } from "@/lib/conversations";
export function POST(req: Request) { return handle(async () => {
  protectMutation(req);
  const { user, client } = await identity(req), { query, page } = journalTitleSearchInput.parse(await req.json());
  const { data, error } = await client.from("journal_entries").select("id,title,entry_date").eq("owner", user.id).ilike("title", conversationSearchPattern(query)).order("entry_date", { ascending: false }).order("id", { ascending: false }).range(page * 25, page * 25 + 25);
  if (error) throw new HttpError(503, "Journal title search is unavailable. Check workspace setup.");
  return { items: data.slice(0, 25), nextPage: data.length > 25 ? page + 1 : null };
}, req); }
