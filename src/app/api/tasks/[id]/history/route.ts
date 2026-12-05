import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
type Context = { params: Promise<{ id: string }> };
export function GET(req: Request, ctx: Context) { return handle(async () => { const { client,user } = await identity(req), id = z.string().uuid().parse((await ctx.params).id); const { data,error } = await client.from("task_history").select("id,task_id,title,notes,status,priority,due_date,recorded_at").eq("owner",user.id).eq("task_id",id).order("recorded_at",{ ascending:false }).order("id",{ ascending:false }).limit(100); if (error) throw new HttpError(503,"Task history is unavailable. Check database setup."); return data; },req); }
