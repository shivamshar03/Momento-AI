import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { personInput } from "@/lib/people";
type Context = { params: Promise<{ id: string }> };
export function PATCH(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { user, client } = await identity(req, "writable");
  const id = z.string().uuid().parse((await ctx.params).id), input = personInput.parse(await req.json());
  const { data, error } = await client.from("people").update({ ...input, updated: new Date().toISOString() }).eq("id", id).eq("owner", user.id).select("id,name,relationship,email,phone,birthday,notes,created,updated").maybeSingle();
  if (error) throw new HttpError(503, "Person could not be updated."); if (!data) throw new HttpError(404, "Person not found."); return data;
}, req); }
export function DELETE(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { user, client } = await identity(req, "writable");
  const id = z.string().uuid().parse((await ctx.params).id);
  const { data, error } = await client.from("people").delete().eq("id", id).eq("owner", user.id).select("id").maybeSingle();
  if (error) throw new HttpError(503, "Person could not be deleted."); if (!data) throw new HttpError(404, "Person not found."); return { deleted: true };
}, req); }
