import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { streakWindow, habitScheduledStreak, habitDay } from "@/lib/habits";
type Context = { params: Promise<{ id: string }> };
export function GET(req: Request, ctx: Context) { return handle(async () => {
  const { client, user } = await identity(req), id = z.string().uuid().parse((await ctx.params).id), day = habitDay.parse(new URL(req.url).searchParams.get("day")), { start, end } = streakWindow(day);
  const { data: habit, error: habitError } = await client.from("habits").select("id,schedule_mask").eq("owner", user.id).eq("id", id).maybeSingle();
  if (habitError) throw new HttpError(503, "Scheduled streak is unavailable. Check database setup."); if (!habit) throw new HttpError(404, "Habit not found.");
  const { data, error } = await client.from("habit_checkins").select("day").eq("owner", user.id).eq("habit_id", id).gte("day", start).lte("day", end).limit(365);
  if (error) throw new HttpError(503, "Scheduled streak is unavailable."); return habitScheduledStreak(data.map((row) => row.day), day, habit.schedule_mask);
}, req); }
