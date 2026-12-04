import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
type Context = { params: Promise<{ id: string }> };
export function GET(req: Request, ctx: Context) { return handle(async () => {
  const { client, user } = await identity(req), id = z.string().uuid().parse((await ctx.params).id);
  const { data, error } = await client.from("goal_progress_history").select("id,goal_id,target,progress,unit,completed,recorded_at").eq("owner", user.id).eq("goal_id", id).order("recorded_at", { ascending: false }).order("id", { ascending: false }).limit(100);
  if (error) throw new HttpError(503, "Goal history is unavailable. Check database setup."); return data;
}, req); }
