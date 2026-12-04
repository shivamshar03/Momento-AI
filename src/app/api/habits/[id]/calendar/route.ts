import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { monthBounds } from "@/lib/finance";
type Context = { params: Promise<{ id: string }> };
export function GET(req: Request, ctx: Context) { return handle(async () => {
  const id = z.string().uuid().parse((await ctx.params).id); let bounds: { start: string; end: string }; try { bounds = monthBounds(new URL(req.url).searchParams.get("month") || ""); } catch { throw new HttpError(400, "Enter a valid calendar month."); }
  const { client, user } = await identity(req), { data: habit, error: habitError } = await client.from("habits").select("id").eq("owner", user.id).eq("id", id).maybeSingle();
  if (habitError) throw new HttpError(503, "Habit calendar is unavailable."); if (!habit) throw new HttpError(404, "Habit not found.");
  const { data, error } = await client.from("habit_checkins").select("day").eq("owner", user.id).eq("habit_id", id).gte("day", bounds.start).lt("day", bounds.end).limit(31);
  if (error) throw new HttpError(503, "Habit calendar is unavailable."); return data.map((row) => row.day);
}, req); }
