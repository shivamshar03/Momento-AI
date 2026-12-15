import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { goalInput } from "@/lib/goals";
import { missingGoalClassification } from "@/lib/schema-compat";
type Context = { params: Promise<{ id: string }> };
const baseFields = "id,title,description,target,progress,unit,target_date,completed,created,updated", fields = baseFields + ",priority,horizon";
export function GET(req: Request, ctx: Context) { return handle(async () => {
  const { client, user } = await identity(req), id = z.string().uuid().parse((await ctx.params).id);
  const load = (columns: string) => client.from("goals").select(columns).eq("owner", user.id).eq("id", id).maybeSingle();
  let result = await load(fields), available = true;
  if (result.error && missingGoalClassification(result.error)) { available = false; result = await load(baseFields); }
  if (result.error) throw new HttpError(503, "Goal is unavailable. Check database setup.");
  if (!result.data) throw new HttpError(404, "Goal not found.");
  return { item: result.data, classification_available: available };
}, req); }
export function PATCH(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), id = z.string().uuid().parse((await ctx.params).id), value = goalInput.parse(await req.json()), { priority, horizon, ...base } = value, updated = new Date().toISOString();
  let result = await client.from("goals").update({ ...value, updated }).eq("owner", user.id).eq("id", id).select(fields).maybeSingle();
  if (result.error && missingGoalClassification(result.error)) { if (priority || horizon) throw new HttpError(503, "Apply database migration 033 before saving priority or horizon."); result = await client.from("goals").update({ ...base, updated }).eq("owner", user.id).eq("id", id).select(baseFields).maybeSingle(); }
  if (result.error) throw new HttpError(503, "Goal could not be saved."); if (!result.data) throw new HttpError(404, "Goal not found."); return result.data;
}, req); }
export function DELETE(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), id = z.string().uuid().parse((await ctx.params).id); const { data, error } = await client.from("goals").delete().eq("owner", user.id).eq("id", id).select("id").maybeSingle(); if (error) throw new HttpError(503, "Goal could not be deleted."); if (!data) throw new HttpError(404, "Goal not found."); return { deleted: true };
}, req); }
