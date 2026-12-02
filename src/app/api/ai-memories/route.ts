import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { aiMemoryRequest } from "@/lib/ai-memory";
export function GET(req: Request) { return handle(async () => {
  const { client, user } = await identity(req, "ai");
  const { data, error } = await client.from("ai_memories").select("id,title,content,category,provenance,confidence,importance,include_in_ai,created,updated").eq("owner", user.id).order("updated", { ascending: false }).limit(200);
  if (error) throw new HttpError(503, "AI memories could not be loaded. Check workspace setup.");
  return data;
}, req); }
export function POST(req: Request) { return handle(async () => {
  protectMutation(req); const { client, user, access } = await identity(req, "ai");
  if (!access.writable) throw new HttpError(403, "This workspace is read-only.");
  const { sensitive_acknowledged: _acknowledged, ...value } = aiMemoryRequest.parse(await req.json());
  void _acknowledged;
  const { data, error } = await client.from("ai_memories").insert({ ...value, owner: user.id }).select("id,title,content,category,provenance,confidence,importance,include_in_ai,created,updated").single();
  if (error) throw new HttpError(503, "AI memory could not be saved."); return data;
}, req); }
