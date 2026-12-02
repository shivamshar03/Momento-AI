import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { historyTitle } from "@/lib/history";
type Context = { params: Promise<{ id: string }> };
export function PATCH(req: Request, ctx: Context) {
  return handle(async () => {
    protectMutation(req);
    const { client, user, access } = await identity(req, "ai");
    if (!access.writable) throw new HttpError(403, "This workspace is read-only.");
    const id = z.string().uuid().parse((await ctx.params).id);
    const { title } = z.object({ title: historyTitle }).parse(await req.json());
    const { data, error } = await client.from("assistant_history").update({ title, updated: new Date().toISOString() }).eq("id", id).eq("owner", user.id).select("id,title,question,answer,source_ids,created,updated").maybeSingle();
    if (error) throw new HttpError(503, "Assistant history could not be updated.");
    if (!data) throw new HttpError(404, "History entry not found.");
    return data;
  }, req);
}
export function DELETE(req: Request, ctx: Context) {
  return handle(async () => {
    protectMutation(req);
    const { client, user, access } = await identity(req, "ai");
    if (!access.writable) throw new HttpError(403, "This workspace is read-only.");
    const id = z.string().uuid().parse((await ctx.params).id);
    const { data, error } = await client.from("assistant_history").delete().eq("id", id).eq("owner", user.id).select("id").maybeSingle();
    if (error) throw new HttpError(503, "Assistant history could not be deleted.");
    if (!data) throw new HttpError(404, "History entry not found.");
    return { deleted: true };
  }, req);
}
