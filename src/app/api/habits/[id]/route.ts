import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { habitInput } from "@/lib/habits";
type Context = { params: Promise<{ id: string }> };
export function PATCH(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), id = z.string().uuid().parse((await ctx.params).id), value = habitInput.parse(await req.json()); const { data, error } = await client.from("habits").update({ ...value, updated: new Date().toISOString() }).eq("owner", user.id).eq("id", id).select("id").maybeSingle(); if (error) throw new HttpError(503, "Habit could not be saved."); if (!data) throw new HttpError(404, "Habit not found."); return { updated: true };
}, req); }
export function DELETE(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), id = z.string().uuid().parse((await ctx.params).id); const { data, error } = await client.from("habits").delete().eq("owner", user.id).eq("id", id).select("id").maybeSingle(); if (error) throw new HttpError(503, "Habit could not be deleted."); if (!data) throw new HttpError(404, "Habit not found."); return { deleted: true };
}, req); }
