import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
type Context = { params: Promise<{ id: string }> };
export function GET(req: Request, ctx: Context) { return handle(async () => {
  const { client, user } = await identity(req, "ai");
  const id = z.string().uuid().parse((await ctx.params).id);
  const { data: memory, error: lookupError } = await client.from("ai_memories").select("id").eq("id", id).eq("owner", user.id).maybeSingle();
  if (lookupError) throw new HttpError(503, "AI memory could not be loaded.");
  if (!memory) throw new HttpError(404, "AI memory not found.");
  const { data, error } = await client.from("ai_memory_versions").select("id,title,content,category,provenance,confidence,importance,include_in_ai,changed_at").eq("memory_id", id).eq("owner", user.id).order("changed_at", { ascending: false }).order("id", { ascending: false }).limit(50);
  if (error) throw new HttpError(503, "Memory history could not be loaded. Check workspace setup.");
  return data;
}, req); }
