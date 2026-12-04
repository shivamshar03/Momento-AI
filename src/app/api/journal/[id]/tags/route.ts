import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { journalTagInput } from "@/lib/journal";
type Context = { params: Promise<{ id: string }> };
export function GET(req: Request, ctx: Context) { return handle(async () => {
  const { client, user } = await identity(req), id = z.string().uuid().parse((await ctx.params).id), { data, error } = await client.from("journal_tags").select("entry_id,label,created").eq("owner", user.id).eq("entry_id", id).order("label").limit(20);
  if (error) throw new HttpError(503, "Journal tags are unavailable. Check database setup."); return data;
}, req); }
export function POST(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), id = z.string().uuid().parse((await ctx.params).id), { label } = journalTagInput.parse(await req.json());
  const { data, error } = await client.from("journal_tags").insert({ owner: user.id, entry_id: id, label }).select("entry_id,label,created").single();
  if (error?.code === "23503") throw new HttpError(404, "Journal entry not found."); if (error?.code === "23505") throw new HttpError(409, "This tag already exists."); if (error) throw new HttpError(503, "Journal tag could not be saved."); return data;
}, req); }
export function DELETE(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), id = z.string().uuid().parse((await ctx.params).id), { label } = journalTagInput.parse(await req.json());
  const { data, error } = await client.from("journal_tags").delete().eq("owner", user.id).eq("entry_id", id).eq("label", label).select("label").maybeSingle();
  if (error) throw new HttpError(503, "Journal tag could not be removed."); if (!data) throw new HttpError(404, "Journal tag not found."); return { deleted: true };
}, req); }
