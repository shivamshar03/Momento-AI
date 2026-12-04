import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
type Context = { params: Promise<{ id: string }> };
const input = z.object({ file_id: z.string().uuid() }).strict();
export function GET(req: Request, ctx: Context) { return handle(async () => {
  const { client, user } = await identity(req), id = z.string().uuid().parse((await ctx.params).id);
  const { data, error } = await client.from("finance_receipt_links").select("file_id").eq("owner", user.id).eq("transaction_id", id).maybeSingle();
  if (error) throw new HttpError(503, "Receipt link is unavailable. Check database setup."); return data;
}, req); }
export function PUT(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), id = z.string().uuid().parse((await ctx.params).id), { file_id } = input.parse(await req.json());
  const { data: file, error: fileError } = await client.from("memories").select("id,kind").eq("owner", user.id).eq("id", file_id).maybeSingle();
  if (fileError) throw new HttpError(503, "File could not be checked."); if (!file || file.kind !== "File") throw new HttpError(404, "File not found.");
  const updated = new Date().toISOString(), previous = await client.from("finance_receipt_links").update({ file_id, updated }).eq("owner", user.id).eq("transaction_id", id).select("file_id").maybeSingle();
  if (previous.error) throw new HttpError(503, "Receipt link could not be saved.");
  if (!previous.data) { const result = await client.from("finance_receipt_links").insert({ owner: user.id, transaction_id: id, file_id, updated }); if (result.error?.code === "23503") throw new HttpError(404, "Transaction or file not found."); if (result.error?.code === "23505") throw new HttpError(409, "Receipt link changed in another session. Refresh and retry."); if (result.error) throw new HttpError(503, "Receipt link could not be saved."); }
  return { file_id };
}, req); }
export function DELETE(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), id = z.string().uuid().parse((await ctx.params).id);
  const { error } = await client.from("finance_receipt_links").delete().eq("owner", user.id).eq("transaction_id", id); if (error) throw new HttpError(503, "Receipt link could not be removed."); return { deleted: true };
}, req); }
