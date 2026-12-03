import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { locationName } from "@/lib/locations";
type Context = { params: Promise<{ id: string }> };
export function PATCH(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { user, client } = await identity(req, "writable"), id = z.string().uuid().parse((await ctx.params).id), { name } = z.object({ name: locationName }).strict().parse(await req.json());
  const { data, error } = await client.from("inventory_locations").update({ name, updated: new Date().toISOString() }).eq("owner", user.id).eq("id", id).select("id,parent_id,name,created,updated").maybeSingle();
  if (error) throw new HttpError(503, "Location could not be renamed."); if (!data) throw new HttpError(404, "Location not found."); return data;
}, req); }
export function DELETE(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { user, client } = await identity(req, "writable"), id = z.string().uuid().parse((await ctx.params).id);
  const { data, error } = await client.from("inventory_locations").delete().eq("owner", user.id).eq("id", id).select("id").maybeSingle();
  if (error?.code === "23503") throw new HttpError(409, "Delete child locations first.");
  if (error) throw new HttpError(503, "Location could not be deleted."); if (!data) throw new HttpError(404, "Location not found."); return { deleted: true };
}, req); }
