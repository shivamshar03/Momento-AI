import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { taskInput } from "@/lib/tasks";
type Context = { params: Promise<{ id: string }> };
const fields = "id,title,notes,status,priority,due_date,created,updated";
export function PATCH(req: Request, ctx: Context) { return handle(async () => {
 protectMutation(req); const { client, user } = await identity(req, "writable"), id = z.string().uuid().parse((await ctx.params).id), value = taskInput.parse(await req.json());
 const { data, error } = await client.from("tasks").update({ ...value, updated: new Date().toISOString() }).eq("owner", user.id).eq("id", id).select(fields).maybeSingle(); if (error) throw new HttpError(503, "Task could not be saved."); if (!data) throw new HttpError(404, "Task not found."); return data;
}, req); }
export function DELETE(req: Request, ctx: Context) { return handle(async () => {
 protectMutation(req); const { client, user } = await identity(req, "writable"), id = z.string().uuid().parse((await ctx.params).id);
 const { data, error } = await client.from("tasks").delete().eq("owner", user.id).eq("id", id).select("id").maybeSingle(); if (error) throw new HttpError(503, "Task could not be deleted."); if (!data) throw new HttpError(404, "Task not found."); return { deleted: true };
}, req); }
