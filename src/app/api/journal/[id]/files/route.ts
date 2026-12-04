import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
type Context = { params: Promise<{ id: string }> };
const input = z.object({ file_id: z.string().uuid() }).strict();
export function GET(req: Request, ctx: Context) { return handle(async () => {
  const { client, user } = await identity(req), id = z.string().uuid().parse((await ctx.params).id);
  const links = await client.from("journal_file_links").select("file_id,created").eq("owner", user.id).eq("entry_id", id).order("created", { ascending: false }).order("file_id", { ascending: false }).limit(100);
  if (links.error) throw new HttpError(503, "Journal attachments are unavailable. Check database setup.");
  const ids = links.data.map((link) => link.file_id), files = ids.length ? await client.from("memories").select("id,title,kind").eq("owner", user.id).in("id", ids) : { data: [], error: null };
  if (files.error) throw new HttpError(503, "Journal attachments are unavailable.");
  return links.data.map((link) => ({ ...link, file: files.data.find((file) => file.id === link.file_id && file.kind === "File") || null }));
}, req); }
export function POST(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), id = z.string().uuid().parse((await ctx.params).id), { file_id } = input.parse(await req.json());
  const file = await client.from("memories").select("id,kind").eq("owner", user.id).eq("id", file_id).maybeSingle(); if (file.error) throw new HttpError(503, "File could not be checked."); if (!file.data || file.data.kind !== "File") throw new HttpError(404, "File not found.");
  const { error } = await client.from("journal_file_links").insert({ owner: user.id, entry_id: id, file_id }); if (error?.code === "23503") throw new HttpError(404, "Entry or file not found."); if (error?.code === "23505") throw new HttpError(409, "File is already linked."); if (error) throw new HttpError(503, "File could not be linked."); return { linked: true };
}, req); }
export function DELETE(req: Request, ctx: Context) { return handle(async () => {
  protectMutation(req); const { client, user } = await identity(req, "writable"), id = z.string().uuid().parse((await ctx.params).id), { file_id } = input.parse(await req.json());
  const { error } = await client.from("journal_file_links").delete().eq("owner", user.id).eq("entry_id", id).eq("file_id", file_id); if (error) throw new HttpError(503, "File could not be unlinked."); return { deleted: true };
}, req); }
