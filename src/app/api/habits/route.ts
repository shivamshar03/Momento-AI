import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { habitInput, habitDay, type Habit } from "@/lib/habits";
import { missingHabitSchedule } from "@/lib/schema-compat";
const baseFields = "id,title,notes,archived,created,updated", fields = baseFields + ",schedule_mask";
export function GET(req: Request) { return handle(async () => {
  const { client, user } = await identity(req), params = new URL(req.url).searchParams, page = z.coerce.number().int().min(0).max(10000).parse(params.get("page") || 0), day = habitDay.parse(params.get("day"));
  const load = (columns: string) => client.from("habits").select(columns).eq("owner", user.id).order("updated", { ascending: false }).order("id", { ascending: false }).range(page * 25, page * 25 + 25);
  let result = await load(fields), available = true; if (result.error && missingHabitSchedule(result.error)) { available = false; result = await load(baseFields); }
  if (result.error) throw new HttpError(503, "Habits are unavailable. Check database setup."); const allRows = result.data as unknown as Omit<Habit, "checked">[], rows = allRows.slice(0,25), ids = rows.map((item) => item.id);
  const checks = ids.length ? await client.from("habit_checkins").select("habit_id").eq("owner", user.id).eq("day", day).in("habit_id", ids) : { data: [], error: null };
  if (checks.error) throw new HttpError(503, "Habit check-ins are unavailable. Check database setup."); const checked = new Set(checks.data.map((row) => row.habit_id));
  return { items: rows.map((item) => ({ ...item, checked: checked.has(item.id) })), nextPage: allRows.length > 25 ? page + 1 : null, schedule_available: available };
}, req); }
export function POST(req: Request) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), value = habitInput.parse(await req.json()), { schedule_mask, ...base } = value;
  let result = await client.from("habits").insert({ ...value, owner: user.id }).select(fields).single();
  if (result.error && missingHabitSchedule(result.error)) { if (schedule_mask !== undefined && schedule_mask !== 127) throw new HttpError(503, "Apply database migration 034 before saving a custom schedule."); result = await client.from("habits").insert({ ...base, owner: user.id }).select(baseFields).single(); }
  if (result.error) throw new HttpError(503, "Habit could not be saved."); return result.data;
}, req); }
