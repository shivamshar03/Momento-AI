import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { subscriptionInput } from "@/lib/subscriptions";
type Context = { params: Promise<{ id: string }> };
const fields = "id,name,amount_minor,currency,frequency,renewal_date,cancelled,notes,created,updated";
export function PATCH(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), id = z.string().uuid().parse((await ctx.params).id), value = subscriptionInput.parse(await req.json());
  const { data, error } = await client.from("subscriptions").update({ ...value, updated: new Date().toISOString() }).eq("owner", user.id).eq("id", id).select(fields).maybeSingle(); if (error) throw new HttpError(503, "Subscription could not be saved."); if (!data) throw new HttpError(404, "Subscription not found."); return data;
}, req); }
export function DELETE(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), id = z.string().uuid().parse((await ctx.params).id);
  const { data, error } = await client.from("subscriptions").delete().eq("owner", user.id).eq("id", id).select("id").maybeSingle(); if (error) throw new HttpError(503, "Subscription could not be deleted."); if (!data) throw new HttpError(404, "Subscription not found."); return { deleted: true };
}, req); }
