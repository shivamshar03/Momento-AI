import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { conversationTitle } from "@/lib/conversations";
type Context = { params: Promise<{ id: string }> };
export function PATCH(req: Request, ctx: Context) {
  return handle(async () => {
    protectMutation(req); const { client, user, access } = await identity(req, "ai");
    if (!access.writable) throw new HttpError(403, "This workspace is read-only.");
    const id = z.string().uuid().parse((await ctx.params).id), { title } = z.object({ title: conversationTitle }).parse(await req.json());
    const { data, error } = await client.from("ai_conversations").update({ title, updated: new Date().toISOString() }).eq("id", id).eq("owner", user.id).select("id,title,created,updated").maybeSingle();
    if (error) throw new HttpError(503, "Conversation could not be renamed.");
    if (!data) throw new HttpError(404, "Conversation not found.");
    return data;
  }, req);
}
export function DELETE(req: Request, ctx: Context) {
  return handle(async () => {
    protectMutation(req); const { client, user, access } = await identity(req, "ai");
    if (!access.writable) throw new HttpError(403, "This workspace is read-only.");
    const id = z.string().uuid().parse((await ctx.params).id);
    const { data, error } = await client.from("ai_conversations").delete().eq("id", id).eq("owner", user.id).select("id").maybeSingle();
    if (error) throw new HttpError(503, "Conversation could not be deleted.");
    if (!data) throw new HttpError(404, "Conversation not found.");
    return { deleted: true };
  }, req);
}
