import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { taskSearchInput } from "@/lib/tasks";
import { conversationSearchPattern } from "@/lib/conversations";
export function POST(req: Request) { return handle(async () => {
  protectMutation(req);
  const { user, client } = await identity(req), { query, page, summary } = taskSearchInput.parse(await req.json());
  const fields = summary ? "id,title,status,due_date" : "id,title,notes,status,priority,due_date,created,updated";
  const { data, error } = await client.from("tasks").select(fields).eq("owner", user.id).ilike("title", conversationSearchPattern(query)).order("updated", { ascending: false }).order("id", { ascending: false }).range(page * 25, page * 25 + 25);
  if (error) throw new HttpError(503, "Task search is unavailable. Check workspace setup.");
  return { items: data.slice(0, 25), nextPage: data.length > 25 ? page + 1 : null };
}, req); }
