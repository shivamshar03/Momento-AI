import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { habitInput, habitDay } from "@/lib/habits";
const fields = "id,title,notes,archived,created,updated";
export function GET(req: Request) { return handle(async () => {
  const { client, user } = await identity(req), params = new URL(req.url).searchParams, page = z.coerce.number().int().min(0).max(10000).parse(params.get("page") || 0), day = habitDay.parse(params.get("day"));
  const { data, error } = await client.from("habits").select(fields).eq("owner", user.id).order("updated", { ascending: false }).order("id", { ascending: false }).range(page * 25, page * 25 + 25);
  if (error) throw new HttpError(503, "Habits are unavailable. Check database setup."); const rows = data.slice(0, 25), ids = rows.map((item) => item.id);
  const checks = ids.length ? await client.from("habit_checkins").select("habit_id").eq("owner", user.id).eq("day", day).in("habit_id", ids) : { data: [], error: null };
  if (checks.error) throw new HttpError(503, "Habit check-ins are unavailable. Check database setup."); const checked = new Set(checks.data.map((row) => row.habit_id));
  return { items: rows.map((item) => ({ ...item, checked: checked.has(item.id) })), nextPage: data.length > 25 ? page + 1 : null };
}, req); }
export function POST(req: Request) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), value = habitInput.parse(await req.json()); const { data, error } = await client.from("habits").insert({ ...value, owner: user.id }).select(fields).single(); if (error) throw new HttpError(503, "Habit could not be saved."); return data;
}, req); }
