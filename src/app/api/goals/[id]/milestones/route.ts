import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { milestoneInput } from "@/lib/goals";
type Context = { params: Promise<{ id: string }> };
const fields = "id,goal_id,title,completed,created,updated";
export function GET(req: Request, ctx: Context) { return handle(async () => {
  const { client, user } = await identity(req), id = z.string().uuid().parse((await ctx.params).id);
  const { data, error } = await client.from("goal_milestones").select(fields).eq("owner", user.id).eq("goal_id", id).order("created").order("id").limit(100);
  if (error) throw new HttpError(503, "Goal milestones are unavailable. Check database setup."); return data;
}, req); }
export function POST(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), id = z.string().uuid().parse((await ctx.params).id), value = milestoneInput.parse(await req.json());
  const { data, error } = await client.from("goal_milestones").insert({ ...value, goal_id: id, owner: user.id }).select(fields).single();
  if (error?.code === "23503") throw new HttpError(404, "Goal not found."); if (error) throw new HttpError(503, "Milestone could not be saved."); return data;
}, req); }
