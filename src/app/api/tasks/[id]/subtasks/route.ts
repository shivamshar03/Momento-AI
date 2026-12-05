import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { subtaskInput } from "@/lib/tasks";
type Context = { params: Promise<{ id: string }> };
const fields = "id,task_id,title,done,created,updated";
export function GET(req: Request, ctx: Context) { return handle(async () => { const { client, user } = await identity(req), id = z.string().uuid().parse((await ctx.params).id); const { data,error } = await client.from("task_subtasks").select(fields).eq("owner",user.id).eq("task_id",id).order("created").order("id").limit(100); if (error) throw new HttpError(503,"Subtasks are unavailable. Check database setup."); return data; },req); }
export function POST(req: Request, ctx: Context) { return handle(async () => { protectMutation(req); const { client,user } = await identity(req,"writable"), id = z.string().uuid().parse((await ctx.params).id), value = subtaskInput.parse(await req.json()); const { data,error } = await client.from("task_subtasks").insert({ ...value, owner:user.id, task_id:id }).select(fields).single(); if (error?.code === "23503") throw new HttpError(404,"Task not found."); if (error) throw new HttpError(503,"Subtask could not be saved."); return data; },req); }
