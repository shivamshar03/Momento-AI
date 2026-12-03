import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { habitDay } from "@/lib/habits";
import { handle, protectMutation } from "@/lib/server/http";
type Context = { params: Promise<{ id: string; day: string }> };
export function PUT(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), params = await ctx.params, id = z.string().uuid().parse(params.id), day = habitDay.parse(params.day);
  const { data: habit, error: lookupError } = await client.from("habits").select("id,archived").eq("owner", user.id).eq("id", id).maybeSingle();
  if (lookupError) throw new HttpError(503, "Habit could not be checked."); if (!habit) throw new HttpError(404, "Habit not found."); if (habit.archived) throw new HttpError(409, "Restore the habit before adding a check-in.");
  const { error } = await client.from("habit_checkins").upsert({ owner: user.id, habit_id: id, day }, { onConflict: "owner,habit_id,day", ignoreDuplicates: true });
  if (error) throw new HttpError(503, "Check-in could not be saved."); return { checked: true };
}, req); }
export function DELETE(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), params = await ctx.params, id = z.string().uuid().parse(params.id), day = habitDay.parse(params.day);
  const { error } = await client.from("habit_checkins").delete().eq("owner", user.id).eq("habit_id", id).eq("day", day); if (error) throw new HttpError(503, "Check-in could not be removed."); return { checked: false };
}, req); }
