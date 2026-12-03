import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { goalInput } from "@/lib/goals";
import { missingGoalClassification } from "@/lib/schema-compat";
const baseFields = "id,title,description,target,progress,unit,target_date,completed,created,updated", fields = baseFields + ",priority,horizon";
export function GET(req: Request) { return handle(async () => {
  const { client, user } = await identity(req), page = z.coerce.number().int().min(0).max(10000).parse(new URL(req.url).searchParams.get("page") || 0);
  const load = (columns: string) => client.from("goals").select(columns).eq("owner", user.id).order("updated", { ascending: false }).order("id", { ascending: false }).range(page * 25, page * 25 + 25);
  let result = await load(fields), available = true; if (result.error && missingGoalClassification(result.error)) { available = false; result = await load(baseFields); }
  if (result.error) throw new HttpError(503, "Goals are unavailable. Check database setup."); return { items: result.data.slice(0,25), nextPage: result.data.length > 25 ? page + 1 : null, classification_available: available };
}, req); }
export function POST(req: Request) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), value = goalInput.parse(await req.json()), { priority, horizon, ...base } = value;
  let result = await client.from("goals").insert({ ...value, owner: user.id }).select(fields).single();
  if (result.error && missingGoalClassification(result.error)) { if (priority || horizon) throw new HttpError(503, "Apply database migration 033 before saving priority or horizon."); result = await client.from("goals").insert({ ...base, owner: user.id }).select(baseFields).single(); }
  if (result.error) throw new HttpError(503, "Goal could not be saved."); return result.data;
}, req); }
