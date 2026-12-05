import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { recurrenceFrequency } from "@/lib/reminder-recurrence";
type Context = { params: Promise<{ id: string }> };
export function GET(req: Request, ctx: Context) { return handle(async () => {
  const { client, user } = await identity(req), id = z.string().uuid().parse((await ctx.params).id), { data, error } = await client.from("reminder_recurrences").select("frequency,scheduled_due").eq("owner", user.id).eq("memory_id", id).maybeSingle();
  if (error) throw new HttpError(503, "Reminder recurrence is unavailable. Check database setup."); return data;
}, req); }
export function PUT(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { client } = await identity(req, "writable"), id = z.string().uuid().parse((await ctx.params).id), { frequency } = z.object({ frequency: recurrenceFrequency }).strict().parse(await req.json());
  const { data, error } = await client.rpc("memento_set_reminder_recurrence", { p_id: id, p_frequency: frequency }); if (error?.code === "P0002") throw new HttpError(404, "Active reminder not found."); if (error) throw new HttpError(503, "Reminder recurrence could not be saved."); return data[0];
}, req); }
export function DELETE(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), id = z.string().uuid().parse((await ctx.params).id), { error } = await client.from("reminder_recurrences").delete().eq("owner", user.id).eq("memory_id", id); if (error) throw new HttpError(503, "Reminder recurrence could not be disabled."); return { deleted: true };
}, req); }
