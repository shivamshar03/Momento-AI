import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { z } from "zod";
import { legacyPage, missingAiMemorySearch } from "@/lib/schema-compat";
import { aiMemoryRequest } from "@/lib/ai-memory";
export function GET(req: Request) { return handle(async () => {
  const { client, user } = await identity(req, "ai");
  const params = new URL(req.url).searchParams;
  const query = z.string().trim().max(120).parse(params.get("q") || "");
  const page = params.has("page") ? z.coerce.number().int().min(0).max(10000).parse(params.get("page")) : undefined;
  if (page !== undefined) {
    const { data, error } = await client.rpc("memento_search_ai_memories", { p_query: query, p_offset: page * 20, p_limit: 21 });
    if (!error) return { items: data.slice(0, 20), nextPage: data.length > 20 ? page + 1 : null };
    if (!missingAiMemorySearch(error)) throw new HttpError(503, "AI memory search could not be completed.");
  }
  const { data, error } = await client.from("ai_memories").select("id,title,content,category,provenance,confidence,importance,include_in_ai,created,updated").eq("owner", user.id).order("updated", { ascending: false }).limit(200);
  if (error) throw new HttpError(503, "AI memories could not be loaded. Check workspace setup.");
  if (page === undefined) return data;
  const term = query.toLocaleLowerCase();
  const filtered = data.filter((item) => [item.title, item.content, item.category, item.provenance].some((field) => String(field).toLocaleLowerCase().includes(term)));
  return legacyPage(filtered, page);
}, req); }
export function POST(req: Request) { return handle(async () => {
  protectMutation(req); const { client, user, access } = await identity(req, "ai");
  if (!access.writable) throw new HttpError(403, "This workspace is read-only.");
  const { sensitive_acknowledged: _acknowledged, ...value } = aiMemoryRequest.parse(await req.json());
  void _acknowledged;
  const { data, error } = await client.from("ai_memories").insert({ ...value, owner: user.id }).select("id,title,content,category,provenance,confidence,importance,include_in_ai,created,updated").single();
  if (error) throw new HttpError(503, "AI memory could not be saved."); return data;
}, req); }
