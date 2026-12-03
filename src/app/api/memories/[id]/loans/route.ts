import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { loanInput } from "@/lib/loans";
type Context = { params: Promise<{ id: string }> };
const fields = "id,memory_id,direction,person,loan_date,due_date,returned,notes,created,updated";
export function GET(req: Request, ctx: Context) { return handle(async () => { const { client, user } = await identity(req), id = z.string().uuid().parse((await ctx.params).id); const { data, error } = await client.from("inventory_loans").select(fields).eq("owner", user.id).eq("memory_id", id).order("created", { ascending: false }).order("id", { ascending: false }).limit(100); if (error) throw new HttpError(503, "Lending records are unavailable. Check database setup."); return data; }, req); }
export function POST(req: Request, ctx: Context) { return handle(async () => { protectMutation(req); const { client, user } = await identity(req, "writable"), id = z.string().uuid().parse((await ctx.params).id), value = loanInput.parse(await req.json()); const { data, error } = await client.from("inventory_loans").insert({ ...value, owner: user.id, memory_id: id }).select(fields).single(); if (error?.code === "23503") throw new HttpError(404, "Save item details before adding a lending record."); if (error) throw new HttpError(503, "Lending record could not be saved."); return data; }, req); }
