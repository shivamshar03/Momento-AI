import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { taskInput } from "@/lib/tasks";
const fields = "id,title,notes,status,priority,due_date,created,updated";
export function GET(req: Request) { return handle(async () => {
 const { client, user } = await identity(req), page = z.coerce.number().int().min(0).max(10000).parse(new URL(req.url).searchParams.get("page") || 0);
 const { data, error } = await client.from("tasks").select(fields).eq("owner", user.id).order("updated", { ascending: false }).order("id", { ascending: false }).range(page * 25, page * 25 + 25);
 if (error) throw new HttpError(503, "Tasks are unavailable. Check database setup."); return { items: data.slice(0,25), nextPage: data.length > 25 ? page + 1 : null };
}, req); }
export function POST(req: Request) { return handle(async () => {
 protectMutation(req); const { client, user } = await identity(req, "writable"), value = taskInput.parse(await req.json());
 const { data, error } = await client.from("tasks").insert({ ...value, owner: user.id }).select(fields).single(); if (error) throw new HttpError(503, "Task could not be saved."); return data;
}, req); }
