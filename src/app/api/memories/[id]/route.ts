import { z } from "zod";
import { identity } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { getMemory, saveMemory, removeMemory } from "@/lib/server/repository";
import { inputSchema } from "@/lib/memory";
type Context = { params: Promise<{ id: string }> };
export function GET(req: Request, ctx: Context) {
  return handle(async () => {
    const { user } = await identity(req);
    const { objectKey, ...record } = await getMemory(
      user.id,
      z
        .string()
        .uuid()
        .parse((await ctx.params).id),
    );
    return record;
  }, req);
}
export function PATCH(req: Request, ctx: Context) {
  return handle(async () => {
    protectMutation(req);
    const { user } = await identity(req, "writable");
    return saveMemory(
      user.id,
      inputSchema.parse(await req.json()),
      z
        .string()
        .uuid()
        .parse((await ctx.params).id),
    );
  }, req);
}
export function DELETE(req: Request, ctx: Context) {
  return handle(async () => {
    protectMutation(req);
    const { user } = await identity(req, "writable");
    await removeMemory(
      user.id,
      z
        .string()
        .uuid()
        .parse((await ctx.params).id),
    );
    return { deleted: true };
  }, req);
}
