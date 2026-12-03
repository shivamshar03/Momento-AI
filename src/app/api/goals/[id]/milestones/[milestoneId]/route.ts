import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { milestoneInput } from "@/lib/goals";
type Context = { params: Promise<{ id: string; milestoneId: string }> };
export function PATCH(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), params = await ctx.params, id = z.string().uuid().parse(params.id), milestone = z.string().uuid().parse(params.milestoneId), value = milestoneInput.parse(await req.json());
  const { data, error } = await client.from("goal_milestones").update({ ...value, updated: new Date().toISOString() }).eq("owner", user.id).eq("goal_id", id).eq("id", milestone).select("id").maybeSingle(); if (error) throw new HttpError(503, "Milestone could not be saved."); if (!data) throw new HttpError(404, "Milestone not found."); return { updated: true };
}, req); }
export function DELETE(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), params = await ctx.params, id = z.string().uuid().parse(params.id), milestone = z.string().uuid().parse(params.milestoneId);
  const { data, error } = await client.from("goal_milestones").delete().eq("owner", user.id).eq("goal_id", id).eq("id", milestone).select("id").maybeSingle(); if (error) throw new HttpError(503, "Milestone could not be deleted."); if (!data) throw new HttpError(404, "Milestone not found."); return { deleted: true };
}, req); }
