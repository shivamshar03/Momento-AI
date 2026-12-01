import { z } from "zod";
import { identity } from "@/lib/server/auth";
import { handle, protectMutation } from "@/lib/server/http";
import { completeReminder } from "@/lib/server/repository";

export function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    protectMutation(req);
    const { user } = await identity(req, "writable");
    const id = z.string().uuid().parse((await ctx.params).id);
    const { due } = z.object({ due: z.string().datetime() }).parse(await req.json());
    return completeReminder(user.id, id, due);
  }, req);
}
