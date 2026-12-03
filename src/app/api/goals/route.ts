import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { goalInput } from "@/lib/goals";
const fields = "id,title,description,target,progress,unit,target_date,completed,created,updated";
export function GET(req: Request) { return handle(async () => {
  const { client, user } = await identity(req), page = z.coerce.number().int().min(0).max(10000).parse(new URL(req.url).searchParams.get("page") || 0);
  const { data, error } = await client.from("goals").select(fields).eq("owner", user.id).order("updated", { ascending: false }).order("id", { ascending: false }).range(page * 25, page * 25 + 25);
  if (error) throw new HttpError(503, "Goals are unavailable. Check database setup."); return { items: data.slice(0,25), nextPage: data.length > 25 ? page + 1 : null };
}, req); }
export function POST(req: Request) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), value = goalInput.parse(await req.json()); const { data, error } = await client.from("goals").insert({ ...value, owner: user.id }).select(fields).single(); if (error) throw new HttpError(503, "Goal could not be saved."); return data;
}, req); }
