import { z } from "zod";
import { identity, HttpError } from "@/lib/server/auth";
import { handle } from "@/lib/server/http";
import { getMemory } from "@/lib/server/repository";
export function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { user, client } = await identity(req);
    const memory = await getMemory(
      user.id,
      z
        .string()
        .uuid()
        .parse((await ctx.params).id),
    );
    if (!memory.objectKey) throw new HttpError(404, "No file attached.");
    const { data, error } = await client.storage
      .from("memento-private")
      .createSignedUrl(memory.objectKey, 60, {
        download: memory.filename || true,
      });
    if (error) throw new HttpError(502, "File download unavailable.");
    return { url: data.signedUrl };
  }, req);
}
