import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
type Context = { params: Promise<{ id: string }> };
const input = z.object({ habit_id: z.string().uuid() }).strict();
export function GET(req: Request, ctx: Context) { return handle(async () => {
  const { client, user } = await identity(req), id = z.string().uuid().parse((await ctx.params).id), rawPage = new URL(req.url).searchParams.get("page"), page = rawPage === null ? null : z.coerce.number().int().min(0).max(10000).parse(rawPage);
  const query = client.from("goal_habits").select("habit_id,created").eq("owner", user.id).eq("goal_id", id).order("created", { ascending: false }).order("habit_id", { ascending: false });
  const links = await (page === null ? query.limit(100) : query.range(page * 25, page * 25 + 25));
  if (links.error) throw new HttpError(503, "Linked habits are unavailable. Check database setup.");
  const visible = page === null ? links.data : links.data.slice(0, 25), ids = visible.map((item) => item.habit_id), habits = ids.length ? await client.from("habits").select("id,title,archived").eq("owner", user.id).in("id", ids) : { data: [], error: null };
  if (habits.error) throw new HttpError(503, "Linked habits are unavailable.");
  const items = visible.map((link) => ({ ...link, habit: habits.data.find((habit) => habit.id === link.habit_id) || null }));
  return page === null ? items : { items, nextPage: links.data.length > 25 ? page + 1 : null };
}, req); }
export function POST(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), id = z.string().uuid().parse((await ctx.params).id), { habit_id } = input.parse(await req.json());
  const { error } = await client.from("goal_habits").insert({ owner: user.id, goal_id: id, habit_id });
  if (error?.code === "23503") throw new HttpError(404, "Goal or habit not found."); if (error?.code === "23505") throw new HttpError(409, "Habit is already linked."); if (error) throw new HttpError(503, "Habit could not be linked."); return { linked: true };
}, req); }
export function DELETE(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), id = z.string().uuid().parse((await ctx.params).id), { habit_id } = input.parse(await req.json());
  const { error } = await client.from("goal_habits").delete().eq("owner", user.id).eq("goal_id", id).eq("habit_id", habit_id); if (error) throw new HttpError(503, "Habit could not be unlinked."); return { deleted: true };
}, req); }
