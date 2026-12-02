import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { aiMemoryRequest } from "@/lib/ai-memory";
type Context = { params: Promise<{ id: string }> };
export function PATCH(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { client, user, access } = await identity(req, "ai");
  if (!access.writable) throw new HttpError(403, "This workspace is read-only.");
  const id = z.string().uuid().parse((await ctx.params).id), request = aiMemoryRequest.parse(await req.json());
  const { sensitive_acknowledged: _acknowledged, ...value } = request; void _acknowledged;
  const { data, error } = await client.from("ai_memories").update({ ...value, updated: new Date().toISOString() }).eq("id", id).eq("owner", user.id).select("id,title,content,category,provenance,confidence,importance,include_in_ai,created,updated").maybeSingle();
  if (error) throw new HttpError(503, "AI memory could not be updated."); if (!data) throw new HttpError(404, "AI memory not found."); return data;
}, req); }
export function DELETE(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { client, user, access } = await identity(req, "ai");
  if (!access.writable) throw new HttpError(403, "This workspace is read-only.");
  const id = z.string().uuid().parse((await ctx.params).id);
  const { data, error } = await client.from("ai_memories").delete().eq("id", id).eq("owner", user.id).select("id").maybeSingle();
  if (error) throw new HttpError(503, "AI memory could not be deleted."); if (!data) throw new HttpError(404, "AI memory not found."); return { deleted: true };
}, req); }
