import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { interactionInput } from "@/lib/people";
type Context = { params: Promise<{ id: string; interactionId: string }> };
export function PATCH(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), params = await ctx.params;
  const person = z.string().uuid().parse(params.id), id = z.string().uuid().parse(params.interactionId), input = interactionInput.parse(await req.json());
  const { data, error } = await client.from("people_interactions").update({ ...input, updated: new Date().toISOString() }).eq("owner", user.id).eq("person_id", person).eq("id", id).select("id,person_id,occurred_at,kind,notes,created,updated").maybeSingle();
  if (error) throw new HttpError(503, "Interaction could not be updated."); if (!data) throw new HttpError(404, "Interaction not found."); return data;
}, req); }
export function DELETE(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), params = await ctx.params;
  const person = z.string().uuid().parse(params.id), id = z.string().uuid().parse(params.interactionId);
  const { data, error } = await client.from("people_interactions").delete().eq("owner", user.id).eq("person_id", person).eq("id", id).select("id").maybeSingle();
  if (error) throw new HttpError(503, "Interaction could not be deleted."); if (!data) throw new HttpError(404, "Interaction not found."); return { deleted: true };
}, req); }
