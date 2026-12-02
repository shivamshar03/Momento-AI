import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { personInput } from "@/lib/people";
import { conversationSearchPattern } from "@/lib/conversations";
export function GET(req: Request) { return handle(async () => {
  const { user, client } = await identity(req);
  const params = new URL(req.url).searchParams;
  const query = z.string().trim().max(120).parse(params.get("q") || "");
  const page = z.coerce.number().int().min(0).max(10000).parse(params.get("page") || 0);
  let request = client.from("people").select("id,name,relationship,email,phone,birthday,notes,created,updated").eq("owner", user.id);
  if (query) request = request.ilike("name", conversationSearchPattern(query));
  const { data, error } = await request.order("updated", { ascending: false }).order("id", { ascending: true }).range(page * 20, page * 20 + 20);
  if (error) throw new HttpError(503, "People could not be loaded. Check workspace setup.");
  return { items: data.slice(0, 20), nextPage: data.length > 20 ? page + 1 : null };
}, req); }
export function POST(req: Request) { return handle(async () => {
  protectMutation(req); const { user, client } = await identity(req, "writable");
  const input = personInput.parse(await req.json());
  const { data, error } = await client.from("people").insert({ ...input, owner: user.id }).select("id,name,relationship,email,phone,birthday,notes,created,updated").single();
  if (error) throw new HttpError(503, "Person could not be saved."); return data;
}, req); }
